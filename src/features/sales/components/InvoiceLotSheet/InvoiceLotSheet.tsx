import type { InvoiceLineGroup, LotForSale, OrderSheet } from "@/features/sales/models/InvoiceEditor";
import { Button, Sheet } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { isSheetLine, lotChoices, lotKgLeft, sheetChoices, sheetKgOf } from "@/features/sales/utils/invoiceEditor";
import { date, num } from "@/utils/format";

/** Vì sao phiếu cân chưa lập hóa đơn được. */
function sheetState(sheet: OrderSheet): string {
  if (sheet.invoiceCode) return `Đã lập hóa đơn ${sheet.invoiceCode}`;
  switch (sheet.stage) {
    case "AwaitingTrader": return "Chờ thương lái đồng ý số cân";
    case "AwaitingCooperative": return "Chờ HTX trả lời thương lái";
    case "Agreed": return "Thương lái đã đồng ý";
    default: return sheet.canInvoice ? "Đã cân xong" : "Chưa cân xong";
  }
}

/** Chọn nơi lấy hàng của một sản phẩm: phiếu cân của đơn (kg theo phiếu), hoặc một lô đã cân còn hàng. Bấm là lấy và đóng. */
export function InvoiceLotSheet({ group, lots, sheets, ownSheets, onPickLot, onPickSheet, onClose }: {
  group: InvoiceLineGroup | null;
  lots: readonly LotForSale[];
  sheets: readonly OrderSheet[];
  /** Phiếu cân mà hóa đơn đang sửa đã dùng: chọn lại được dù phiếu đã có hóa đơn. */
  ownSheets: ReadonlySet<string>;
  onPickLot: (lot: LotForSale) => void;
  onPickSheet: (sheet: OrderSheet) => void;
  onClose: () => void;
}) {
  const productId = group?.lines[0].productId ?? "";
  const orderSheets = group ? sheetChoices(group, sheets) : [];
  const freeLots = group ? lotChoices(group, lots) : [];
  const takenLots = new Set(group?.lines.filter((line) => !isSheetLine(line)).map((line) => line.lotId));
  const takenSheets = new Set(group?.lines.map((line) => line.sheetId));
  return (
    <Sheet visible={!!group} onClose={onClose} autoHeight mask handler swipeToClose title={group ? `Lấy ${group.lines[0].productName} từ đâu?` : ""}>
      <div className="sheet-form form">
        {orderSheets.length > 0 && <>
          <p className="form__intro">Phiếu cân của đơn này</p>
          <Rows>
            {orderSheets.map((sheet) => {
              const taken = takenSheets.has(sheet.sheetId), usable = !taken && (sheet.canInvoice || ownSheets.has(sheet.sheetId));
              return <Row key={sheet.sheetId} title={sheet.sheetCode} meta={`${num(sheet.cageCount, "lồng")} · ${num(sheetKgOf(sheet, productId), "kg")}`}
                badge={<Badge text={taken ? "Đang lấy" : sheetState(sheet)} tone={taken || usable ? "success" : "neutral"} />} onClick={usable ? () => onPickSheet(sheet) : undefined} />;
            })}
          </Rows>
        </>}
        {freeLots.length > 0 && <>
          <p className="form__intro">Lô đã cân còn hàng</p>
          <Rows>
            {freeLots.map((lot) => {
              const taken = takenLots.has(lot.id);
              return <Row key={lot.id} title={lot.lotCode} meta={`${lot.zoneName} · bè ${lot.raftCode} · thu ${date(lot.harvestDate)} · còn ${num(lotKgLeft(lot, productId), "kg")}`}
                badge={taken ? <Badge text="Đang lấy" tone="success" /> : lot.suggested ? <Badge text="Thu cho đơn này" tone="success" /> : undefined} onClick={taken ? undefined : () => onPickLot(lot)} />;
            })}
          </Rows>
        </>}
        {!orderSheets.length && !freeLots.length && <Empty icon="zi-inbox" title="Chưa có hàng đã cân" text="Thu hoạch và cân ở cảng xong thì lô hiện ở đây." />}
        <Button fullWidth size="large" variant="secondary" onClick={onClose}>Đóng</Button>
      </div>
    </Sheet>
  );
}
