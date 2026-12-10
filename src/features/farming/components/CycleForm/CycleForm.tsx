import type { CycleDraft, CycleView } from "@/features/farming/models/Cycle";
import { Button, Input, Select } from "zmp-ui";

import DateField from "@/components/DateField/DateField";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import PhotoCapture from "@/components/PhotoCapture/PhotoCapture";
import { CULTIVATION_LIMITS, cycleHasKind, oysterKinds } from "@/features/farming/services/cultivationService";
import { useLoad } from "@/hooks/useLoad";
import { todayIso } from "@/utils/format";
import "@/features/farming/styles/laneOptions.scss";

/** Số thập phân viết kiểu Việt (dấu phẩy), để ô nhập không đọc nhầm dấu chấm là phân cách nghìn. */
const decimalText = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));

/** Phiếu trống để bắt đầu chu kỳ hôm nay, hoặc phiếu có sẵn giá trị của chu kỳ đang sửa. */
export function cycleDraftOf(cycle?: CycleView): CycleDraft {
  return cycle
    ? {
        productId: cycle.productId ?? "",
        startDate: cycle.startDate,
        expectedSeedQuantity: decimalText(cycle.expectedSeedQuantity),
        targetYieldKg: decimalText(cycle.targetYieldKg),
        note: cycle.note ?? "",
        photos: [],
      }
    : { productId: "", startDate: todayIso(), expectedSeedQuantity: "", targetYieldKg: "", note: "", photos: [] };
}

/**
 * Kế hoạch của chu kỳ (CYCLE-01): bè nuôi loại hàu nào từ ngày nào, với sản lượng mục tiêu. Bắt đầu chu kỳ (`cycle` null): loại hàu và sản lượng mục tiêu bắt buộc,
 * số mảnh giống dự kiến, ghi chú và 0 đến 3 ảnh kế hoạch không bắt buộc. Sửa chu kỳ có loại hàu: loại hàu đổi được tới khi có phiên thả giống đầu tiên, không còn
 * lượng giống dự kiến (máy chủ bỏ qua). Chu kỳ cũ không có loại hàu giữ các ước tính không bắt buộc. Không còn ngày dự kiến thu hoạch.
 */
export function CycleForm({ cycle, draft, error, busy, onChange }: {
  cycle: CycleView | null;
  draft: CycleDraft;
  error: string;
  busy: boolean;
  onChange: (draft: CycleDraft) => void;
}) {
  const set = (patch: Partial<CycleDraft>) => onChange({ ...draft, ...patch });
  const current = cycle?.productId ? { id: cycle.productId, name: cycle.productName ?? "Loại hàu của chu kỳ" } : null;
  const canPick = !cycle || cycle.canChangeProduct;
  const kinds = useLoad(() => (canPick ? oysterKinds(current) : Promise.resolve([])), [canPick, current?.id]);
  const withKind = cycleHasKind(cycle, draft);

  return (
    <div className="card form">
      {canPick ? (
        <Loadable data={kinds.data} error={kinds.error} reload={() => void kinds.reload()}>
          {(list) => list.length ? (
            <>
              <Select label={cycle ? "Loại hàu nuôi" : "Loại hàu nuôi (bắt buộc)"} placeholder="Chọn loại hàu" value={draft.productId} disabled={busy} closeOnSelect
                onChange={(v) => set({ productId: String(v) })}>
                {list.map((k) => <Select.Option key={k.id} value={k.id} title={k.code ? `${k.name} · ${k.code}` : k.name} />)}
              </Select>
              {cycle && <p className="form__hint">Đổi được cho tới khi có phiên thả giống đầu tiên.</p>}
            </>
          ) : (
            <div className="form">
              <p className="form__hint" role="alert">Chưa có loại hàu nào đang dùng. Chủ HTX cần thêm sản phẩm hàu trong danh mục trước khi bắt đầu chu kỳ.</p>
              <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void kinds.reload()}>Tải lại</Button>
            </div>
          )}
        </Loadable>
      ) : cycle?.productId ? (
        <p className="form__hint">Loại hàu nuôi: {cycle.productName ?? "đã chọn"}. Đã thả giống nên không đổi được loại hàu.</p>
      ) : null}
      <DateField label="Ngày bắt đầu nuôi" value={draft.startDate || null} onChange={(startDate) => set({ startDate })} disabled={busy} />
      <NumberInput label={withKind ? "Sản lượng mục tiêu (kg, bắt buộc)" : "Sản lượng mục tiêu (kg, không bắt buộc)"} decimal value={draft.targetYieldKg} disabled={busy}
        helperText="Tổng sản lượng dự kiến thu về của chu kỳ." onChange={(targetYieldKg) => set({ targetYieldKg })} />
      {(!cycle || !withKind) && (
        <NumberInput label={cycle ? "Lượng giống dự kiến thả (không bắt buộc)" : "Số mảnh giống dự kiến (không bắt buộc)"} decimal value={draft.expectedSeedQuantity} disabled={busy}
          onChange={(expectedSeedQuantity) => set({ expectedSeedQuantity })} />
      )}
      {(!cycle || withKind) && (
        <Input.TextArea label="Ghi chú (không bắt buộc)" value={draft.note} maxLength={CULTIVATION_LIMITS.cycleNote} showCount disabled={busy}
          onChange={(e) => set({ note: e.target.value })} />
      )}
      {!cycle && <>
        <p className="form__intro">Ảnh kế hoạch (không bắt buộc, tối đa {CULTIVATION_LIMITS.planPhotos} ảnh). Đã có {draft.photos.length} ảnh.</p>
        {draft.photos.map((photo, i) => (
          <div key={`${i}-${photo.size}`} className="harvest-lane">
            <p>Ảnh {i + 1} · {Math.max(1, Math.round(photo.size / 1024))} KB</p>
            <Button size="small" variant="tertiary" type="danger" disabled={busy} onClick={() => set({ photos: draft.photos.filter((_, j) => j !== i) })}>Bỏ ảnh</Button>
          </div>
        ))}
        {draft.photos.length < CULTIVATION_LIMITS.planPhotos && (
          <PhotoCapture label="Chụp ảnh bè" disabled={busy} onPhoto={(photo) => set({ photos: [...draft.photos, photo] })} />
        )}
      </>}
      <FormError text={error} />
    </div>
  );
}
