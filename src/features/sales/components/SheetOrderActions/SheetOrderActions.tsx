import type { LotWeighingSummary, WeighingSheetView } from "@/features/sales/models/LotWeighing";
import { useState } from "react";
import { Button } from "zmp-ui";

import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Section } from "@/components/Section/Section";
import { OrderPickSheet } from "@/features/sales/components/OrderPickSheet/OrderPickSheet";
import { changeSheetOrder, deleteSheet } from "@/features/sales/services/lotWeighingService";
import { canDeleteSheet } from "@/features/sales/utils/weighingSheets";
import { useAction } from "@/hooks/useAction";

/**
 * Đơn của phiếu cân (chỉ Chủ HTX, theo `canChangeOrder`): gắn, đổi, gỡ đơn, xóa phiếu chưa cân gì. Việc nào cũng hỏi lại, nói rõ phần của thương lái bị mất.
 * `disabled`: còn lồng chưa lưu xong, đợi lưu xong để phiên bản gửi đi là phiên bản của số đang nhìn. `onBusy` báo trang đang mở bước xác nhận để không tự cập nhật phiếu dưới tay.
 */
export function SheetOrderActions({ sheet, lot, disabled, onBusy, onChanged, onFailed, onDeleted }: {
  sheet: WeighingSheetView;
  lot: LotWeighingSummary;
  disabled: boolean;
  onBusy: (open: boolean) => void;
  onChanged: (sheet: WeighingSheetView) => void;
  onFailed: () => void;
  onDeleted: () => void;
}) {
  const { busy, run } = useAction();
  const [open, setOpen] = useState<"pick" | "detach" | "delete" | null>(null);
  if (!sheet.canChangeOrder) return null;

  const show = (next: typeof open) => {
    setOpen(next);
    onBusy(next !== null);
  };

  const setOrder = async (salesOrderId: string | null) => {
    const saved = await run(
      () => changeSheetOrder(sheet.lotId, sheet.sheetId, { salesOrderId, rowVersion: sheet.rowVersion }),
      salesOrderId === null ? "Đã gỡ đơn khỏi phiếu cân" : "Đã gắn đơn cho phiếu cân",
    );
    show(null);
    if (saved) onChanged(saved);
    else onFailed();
  };

  const remove = async () => {
    const done = await run(() => deleteSheet(sheet.lotId, sheet.sheetId), `Đã xóa phiếu cân ${sheet.sheetCode}`);
    show(null);
    if (done) onDeleted();
    else onFailed();
  };

  // Có thương lái thì đổi hay gỡ đơn làm mất phần của thương lái ở phiếu này.
  const traderLoss = sheet.traderName
    ? ` Lồng ${sheet.traderName} tự cân, việc đồng ý và báo lồng sai ở phiếu này bị xóa.`
    : "";

  return (
    <Section title="Đơn của phiếu cân">
      <div className="button-stack">
        {disabled && <p className="form__hint">Đợi lưu xong các lồng rồi mới đổi đơn hay xóa phiếu.</p>}
        <Button fullWidth size="large" variant="secondary" disabled={disabled || busy} onClick={() => show("pick")}>{sheet.salesOrderId ? "Đổi đơn" : "Gắn đơn"}</Button>
        {sheet.salesOrderId && <Button fullWidth size="large" variant="secondary" disabled={disabled || busy} onClick={() => show("detach")}>Gỡ đơn</Button>}
        {canDeleteSheet(sheet, lot) && (
          <Button fullWidth size="large" variant="secondary" type="danger" disabled={disabled || busy} onClick={() => show("delete")}>Xóa phiếu cân</Button>
        )}
      </div>

      <OrderPickSheet
        visible={open === "pick"}
        lotId={sheet.lotId}
        title={sheet.salesOrderId ? "Đổi đơn của phiếu cân" : "Gắn đơn cho phiếu cân"}
        confirmText={sheet.salesOrderId ? "Đổi đơn" : "Gắn đơn"}
        message={(order) => `Phiếu ${sheet.sheetCode} sẽ là phiếu cân của ${order}. Các lồng HTX đã cân giữ nguyên.${traderLoss}`}
        exceptId={sheet.salesOrderId}
        busy={busy}
        onClose={() => show(null)}
        onPick={(orderId) => void setOrder(orderId)}
      />
      <ConfirmSheet
        visible={open === "detach"}
        title={`Gỡ đơn ${sheet.orderCode ?? ""}?`}
        message={`Các lồng HTX đã cân ở phiếu ${sheet.sheetCode} được giữ lại thành hàng chưa gắn đơn.${traderLoss}`}
        confirmText="Gỡ đơn"
        danger
        busy={busy}
        onClose={() => show(null)}
        onConfirm={() => void setOrder(null)}
      />
      <ConfirmSheet
        visible={open === "delete"}
        title={`Xóa phiếu cân ${sheet.sheetCode}?`}
        message="Phiếu chưa cân lồng nào nên xóa được. Đơn của phiếu không đổi."
        confirmText="Xóa phiếu cân"
        danger
        busy={busy}
        onClose={() => show(null)}
        onConfirm={() => void remove()}
      />
    </Section>
  );
}
