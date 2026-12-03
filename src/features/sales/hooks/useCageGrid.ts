import type { CageDraft, CageGridRow, PendingCage, WeighingSheetView, WeighingSide } from "@/features/sales/models/LotWeighing";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { cageKg, gridRows, kgInput, kgText, nextNumber, sameKg } from "@/features/sales/utils/cageSlots";
import { num } from "@/utils/format";

const KG_HINT = "Nhập số kg lớn hơn 0, tối đa 3 số sau dấu phẩy (ví dụ 48,5).";

/** Ô chưa có lồng nào: chưa cân và không có thao tác đang chờ lưu. */
const isBlank = (row: CageGridRow) => row.own === null && row.write === null;

/** Phần của hàng đợi ghi lồng mà lưới dùng (xem `useCageQueue`). */
type GridQueue = {
  pending: readonly PendingCage[];
  add: (number: number, kg: number) => void;
  update: (cageId: string, number: number, kg: number) => void;
  remove: (cageId: string, number: number, kg: number) => void;
};

/**
 * Lưới ô cân của phiếu cân (chốt 02/12/2026): mở sẵn `slots` ô (xem `sheetSlots`), gõ kg vào ô nào là cân lồng đó. Ô được đưa vào hàng đợi lưu khi bấm "Tiếp" trên bàn phím (con trỏ nhảy sang
 * ô trống kế tiếp) hoặc khi rời ô. Xóa trắng một ô đã lưu là xóa lồng, hỏi lại trước. Số đang gõ nằm ở `drafts` cho tới khi vào hàng đợi; gõ sai thì ở lại kèm lý do.
 * Trong lúc gõ mà máy khác vừa cân hoặc xóa đúng lồng đó thì không ghi đè: hiện số mới kèm lời báo (`notices`) để người cân quyết định.
 * `editable`: phiếu còn sửa được; phiếu vừa khóa (bên kia chốt, lập hóa đơn) lúc đang gõ dở thì số chưa lưu được ghi lại thành lời báo ở lồng đó, không mất lặng lẽ.
 * `full`: lô đã cân đủ số lồng đã thu nên ô trống không nhận số nữa (chỉ phía HTX); ô đã cân vẫn sửa được.
 */
export function useCageGrid({ side, sheet, slots, full = false, editable, queue, marks }: {
  side: WeighingSide;
  sheet: WeighingSheetView | null;
  slots: number;
  full?: boolean;
  editable: boolean;
  queue: GridQueue;
  marks: Map<number, string>;
}) {
  const [opened, setOpened] = useState<number[]>([]);
  const [drafts, setDrafts] = useState<Record<number, CageDraft>>({});
  const [notices, setNotices] = useState<Record<number, string>>({});
  const [removing, setRemoving] = useState<{ id: string; number: number; kg: number | null } | null>(null);
  const inputs = useRef(new Map<number, HTMLInputElement>());
  // Bản mới nhất ngay lập tức: "Tiếp" lưu ô rồi chuyển tiêu điểm, việc rời ô chạy trước khi React vẽ lại nên không được đọc số cũ.
  const draftsNow = useRef(drafts);

  const rows = sheet ? gridRows({ sheet, side, slots, pending: queue.pending, opened: [...opened, ...Object.keys(drafts).map(Number)], marks, locked: !editable }) : [];
  const rowsNow = useRef(rows);
  rowsNow.current = rows;

  const setDraft = (number: number, draft: CageDraft | null) => {
    const next = { ...draftsNow.current };
    if (draft) next[number] = draft;
    else delete next[number];
    draftsNow.current = next;
    setDrafts(next);
  };

  const setNotice = (number: number, text: string) =>
    setNotices((current) => {
      if (!text && !(number in current)) return current;
      const next = { ...current };
      if (text) next[number] = text;
      else delete next[number];
      return next;
    });

  const editableNow = useRef(editable);
  editableNow.current = editable;

  useEffect(() => {
    const left = Object.entries(draftsNow.current);
    if (editable || left.length === 0) return;
    draftsNow.current = {};
    setDrafts({});
    setRemoving(null);
    // Dòng đang gõ vẫn hiện để người cân thấy lời báo.
    setOpened((current) => [...current, ...left.map(([number]) => Number(number))]);
    setNotices((current) => ({
      ...current,
      ...Object.fromEntries(left.filter(([, draft]) => draft.text).map(([number, draft]) => [number, `Lồng ${number}: phiếu vừa khóa, số ${draft.text} kg bạn gõ chưa lưu.`])),
    }));
  }, [editable]);

  const type = (row: CageGridRow, text: string) => {
    const started = draftsNow.current[row.number];
    setDraft(row.number, { text: kgInput(text), weighed: started ? started.weighed : row.own !== null, base: started ? started.base : row.own?.kg ?? null, error: "" });
    setNotice(row.number, "");
  };

  /** Đưa số đang gõ ở một ô vào hàng đợi lưu. False: chưa xong (gõ sai, máy khác vừa đổi lồng, hoặc đang hỏi lại việc xóa). */
  const commit = (number: number): boolean => {
    const draft = draftsNow.current[number];
    const row = rowsNow.current.find((r) => r.number === number);
    if (!draft || !row) return true;
    // Phiếu vừa khóa: rời ô không gửi nữa, số đang gõ được báo lại ở lồng.
    if (!editableNow.current) return false;
    // Lồng đang có một lần ghi chưa xong: chờ xong rồi mới nhận số mới.
    if (row.write) return false;
    const own = row.own;
    const changedElsewhere = own ? !draft.weighed || !sameKg(own.kg, draft.base) : draft.weighed;

    if (!draft.text) {
      setDraft(number, null);
      if (!own || changedElsewhere) return true;
      setRemoving({ id: own.id, number, kg: own.kg });
      return false;
    }
    const kg = cageKg(draft.text);
    if (kg === null) {
      setDraft(number, { ...draft, error: KG_HINT });
      return false;
    }
    setDraft(number, null);
    if (own && sameKg(own.kg, kg)) return true;
    if (changedElsewhere) {
      setNotice(number, own
        ? `Máy khác vừa cân lồng này${own.kg !== null ? ` ${num(own.kg, "kg")}` : ""}; số ${num(kg, "kg")} bạn gõ chưa lưu. Muốn đổi thì sửa lại ô này.`
        : `Máy khác vừa xóa lồng này; số ${num(kg, "kg")} bạn gõ chưa lưu. Muốn cân lại thì gõ lại ô này.`);
      return false;
    }
    if (own) queue.update(own.id, number, kg);
    else queue.add(number, kg);
    return true;
  };

  const focus = (number: number) => {
    const input = inputs.current.get(number);
    if (!input) return;
    input.scrollIntoView({ block: "center" });
    input.focus({ preventScroll: true });
  };

  /** "Tiếp" trên bàn phím: lưu ô rồi sang ô trống kế tiếp; hết ô trống thì đóng bàn phím. */
  const enter = (number: number) => {
    if (!commit(number)) return;
    const at = rowsNow.current.findIndex((r) => r.number === number);
    const order = [...rowsNow.current.slice(at + 1), ...rowsNow.current.slice(0, Math.max(0, at))];
    const next = full ? undefined : order.find((r) => isBlank(r) && !draftsNow.current[r.number]);
    if (next) focus(next.number);
    else inputs.current.get(number)?.blur();
  };

  /** "Thêm lồng": sang ô trống đang có, hết ô trống thì mở thêm một dòng. */
  const addCage = () => {
    const blank = rowsNow.current.find((r) => isBlank(r) && !draftsNow.current[r.number]);
    if (blank) {
      focus(blank.number);
      return;
    }
    const number = nextNumber(rowsNow.current.map((r) => r.number));
    if (number === null) return;
    // Vẽ dòng mới ngay trong lần chạm để bàn phím mở được.
    flushSync(() => setOpened((current) => [...current, number]));
    focus(number);
  };

  /** Lưu mọi ô đang gõ dở. False: còn ô chưa hợp lệ (con trỏ về ô đầu tiên). */
  const flush = (): boolean => {
    const left = Object.keys(draftsNow.current).map(Number).filter((number) => !commit(number));
    if (left.length > 0) focus(left[0]);
    return left.length === 0;
  };

  const confirmRemove = () => {
    if (removing) queue.remove(removing.id, removing.number, removing.kg ?? 0);
    setRemoving(null);
  };

  return {
    side,
    rows,
    drafts,
    notices,
    removing,
    /** Các lồng có số gõ dở chưa vào hàng đợi. */
    unsaved: Object.keys(drafts).map(Number),
    /** Còn thêm được lồng: lô chưa cân đủ và phiếu chưa đầy. */
    canAdd: !full && (rows.some(isBlank) || nextNumber(rows.map((r) => r.number)) !== null),
    /** Ô trống không nhận số nữa vì lô đã cân đủ lồng; ô đang gõ dở vẫn để sửa, server quyết định khi lưu. */
    isLocked: (row: CageGridRow) => full && isBlank(row) && !drafts[row.number],
    valueOf: (row: CageGridRow) => drafts[row.number]?.text ?? (row.kg !== null ? kgText(row.kg) : ""),
    bind: (number: number) => (element: HTMLInputElement | null) => {
      if (element) inputs.current.set(number, element);
      else inputs.current.delete(number);
    },
    type,
    commit,
    enter,
    focus,
    flush,
    addCage,
    confirmRemove,
    cancelRemove: () => setRemoving(null),
  };
}

export type CageGridState = ReturnType<typeof useCageGrid>;
