import type { WeighingSheetView } from "@/features/sales/models/LotWeighing";
import { useEffect, useState } from "react";
import { Button } from "zmp-ui";

import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { Section } from "@/components/Section/Section";
import { closeWeighing, reopenWeighing } from "@/features/sales/services/lotWeighingService";
import { mismatchLines, needsClosing } from "@/features/sales/utils/weighingClosing";
import { useAction } from "@/hooks/useAction";
import { num } from "@/utils/format";

type Step = "close" | "onBehalf" | "reopen";

/**
 * Chốt phiếu cân của Chủ HTX (chốt 03/12/2026): hai bên khớp từng lồng và thương lái đã đồng ý thì "Chốt phiếu cân". Không khớp được, hoặc thương lái không bấm được, thì "Chốt hộ"
 * kèm lý do bắt buộc; thương lái được báo lý do. Phiếu đã chốt mở lại được kèm lý do khi chưa có hóa đơn. Nút nào hiện là theo cờ của server. Chốt hay mở lại xong, hoặc bị từ chối, thì đọc lại phiếu.
 * `ready`: đưa các ô đang gõ đi lưu, trả false khi còn ô chưa lưu được. `onBusy` báo trang đang mở bước xác nhận để không tự cập nhật phiếu dưới tay.
 */
export function WeighingClosing({ sheet, disabled, notSaved, ready, onBusy, onDone }: {
  sheet: WeighingSheetView;
  disabled: boolean;
  notSaved: string;
  ready: () => boolean;
  onBusy: (open: boolean) => void;
  onDone: () => void;
}) {
  const { busy, run } = useAction();
  const [open, setOpen] = useState<Step | null>(null);
  const trader = sheet.traderName ?? "thương lái";
  const lines = needsClosing(sheet) && !sheet.closure && !sheet.invoiced ? mismatchLines(sheet, "cooperative") : [];
  const onBehalf = !!sheet.canCloseOnBehalf && !sheet.canClose;
  const available = open === "close" ? !!sheet.canClose : open === "onBehalf" ? onBehalf : open === "reopen" ? !!sheet.canReopen : true;

  // Phiếu đọc lại mà bước đang mở không còn làm được (máy khác vừa chốt hay mở lại): đóng bước đó để trang lại tự cập nhật.
  useEffect(() => {
    if (available) return;
    setOpen(null);
    onBusy(false);
  }, [available, onBusy]);

  const nothing = sheet.closure ? !sheet.closure.onBehalfReason && !sheet.canReopen : lines.length === 0 && !sheet.canClose && !onBehalf;
  if (nothing) return null;

  const show = (next: Step | null) => {
    setOpen(next);
    onBusy(next !== null);
  };
  const ask = (next: Step) => {
    if (ready()) show(next);
  };

  const close = async () => {
    await run(() => closeWeighing(sheet.lotId, sheet.sheetId, { rowVersion: sheet.rowVersion }), `Đã chốt phiếu cân ${sheet.sheetCode}`);
    show(null);
    // Bị từ chối cũng đọc lại: thường là một bên vừa sửa lồng nên sự đồng ý đã bị hủy.
    onDone();
  };

  const closeOnBehalf = async (reason: string) => {
    const done = await run(
      () => closeWeighing(sheet.lotId, sheet.sheetId, { rowVersion: sheet.rowVersion, onBehalf: true, reason }),
      `Đã chốt hộ phiếu cân ${sheet.sheetCode}. ${trader} được báo kèm lý do`,
    );
    onDone();
    return done === true;
  };

  const reopen = async (reason: string) => {
    const done = await run(() => reopenWeighing(sheet.lotId, sheet.sheetId, { rowVersion: sheet.rowVersion, reason }), `Đã mở lại phiếu cân ${sheet.sheetCode}`);
    onDone();
    return done === true;
  };

  return (
    <Section title={sheet.closure ? "Phiếu cân đã chốt" : "Chốt phiếu cân"}>
      <div className="button-stack">
        {sheet.closure?.onBehalfReason && <p className="form__intro">Lý do chốt hộ: {sheet.closure.onBehalfReason}</p>}
        {lines.map((line) => <p key={line} className="weighing-total__warning weighing-total__warning--bad">{line}.</p>)}
        {lines.length > 0 && (
          <p className="form__hint">
            Hai bên trao đổi, ai nhập sai thì sửa lồng của mình cho khớp.{onBehalf ? " Vẫn không khớp được thì chốt hộ, ghi rõ lý do." : ""}
          </p>
        )}
        {lines.length === 0 && onBehalf && (
          <p className="form__hint">Hai bên đã khớp từng lồng, chờ {trader} đồng ý. Thương lái không bấm được thì chốt hộ, ghi rõ lý do.</p>
        )}
        {sheet.canClose && <p className="form__hint">{trader} đã đồng ý. Chốt xong hai bên không sửa được nữa và lập được hóa đơn.</p>}
        {(sheet.canClose || onBehalf) && notSaved && <p className="form__hint">{notSaved}</p>}
        {sheet.canClose && <Button fullWidth size="large" disabled={disabled || busy} onClick={() => ask("close")}>Chốt phiếu cân</Button>}
        {onBehalf && <Button fullWidth size="large" variant="secondary" disabled={disabled || busy} onClick={() => ask("onBehalf")}>Chốt hộ (ghi lý do)</Button>}
        {sheet.canReopen && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => show("reopen")}>Mở lại phiếu cân</Button>}
      </div>

      <ConfirmSheet
        visible={open === "close"}
        title="Chốt phiếu cân?"
        message={`Phiếu ${sheet.sheetCode}: ${num(sheet.cages.length, "lồng")}, ${num(sheet.weighedKg, "kg")}, ${trader} đã đồng ý. Chốt xong hai bên không sửa được nữa; cần sửa thì mở lại phiếu trước khi lập hóa đơn.`}
        confirmText="Chốt phiếu cân"
        busy={busy}
        onClose={() => show(null)}
        onConfirm={() => void close()}
      />
      <ReasonSheet
        visible={open === "onBehalf" && onBehalf}
        title="Chốt hộ thương lái?"
        intro={`Phiếu ${sheet.sheetCode} được chốt theo số HTX đã hoàn tất: ${num(sheet.weighedKg, "kg")}. ${
          lines.length > 0 ? `${lines.join(". ")}. ` : ""}${trader} chưa đồng ý và sẽ được báo kèm lý do này. Chốt xong hai bên không sửa được nữa.`}
        confirmText="Chốt hộ"
        required
        danger
        busy={busy}
        onClose={() => show(null)}
        onConfirm={closeOnBehalf}
      />
      <ReasonSheet
        visible={open === "reopen" && !!sheet.canReopen}
        title="Mở lại phiếu cân?"
        intro={`Phiếu ${sheet.sheetCode} mở lại để hai bên sửa. Việc đồng ý bị hủy: hai bên khớp lại, ${trader} đồng ý lại rồi bạn chốt lại. ${trader} được báo kèm lý do này.`}
        confirmText="Mở lại phiếu cân"
        required
        busy={busy}
        onClose={() => show(null)}
        onConfirm={reopen}
      />
    </Section>
  );
}
