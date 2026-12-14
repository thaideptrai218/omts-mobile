import type { SalesReturnDetail } from "@/features/sales/models/SalesReturn";
import { useAtomValue } from "jotai";
import { Button, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { hasFunction } from "@/features/auth/services/permissionsService";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { CancelSalesReturn } from "@/features/sales/components/CancelSalesReturn/CancelSalesReturn";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { SalesReturnBadge } from "@/features/sales/components/SalesReturnBadge/SalesReturnBadge";
import { getSalesReturn } from "@/features/sales/services/salesReturnService";
import { SALES_RETURN_STATUS } from "@/features/sales/utils/salesReturn";
import { useLoad } from "@/hooks/useLoad";
import { date, dateTime, money, num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

export default function SalesReturnDetailPage() {
  return <SalesGate mode="return-view"><ReturnDetail /></SalesGate>;
}

function ReturnDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const permissions = useAtomValue(permissionsAtom);
  const owner = permissions?.isCooperativeOwner ?? false;
  const mayViewInvoice = owner || hasFunction(permissions, "SALES_INVOICES");
  const detail = useLoad(() => getSalesReturn(id), [id]);
  const reload = () => { detail.setData(null); void detail.reload(); };
  return (
    <ManagePage title={detail.data ? `Phiếu trả hàng ${detail.data.code}` : "Phiếu trả hàng"}>
      <Loadable data={detail.data} error={detail.error} reload={reload}>
        {(row) => (
          <>
            <ReturnFacts row={row} />
            <Section title="Hàng trả lại">
              <div className="form">
                {row.lines.map((line) => (
                  <div className="card form" key={line.invoiceLineId}>
                    <p className="weighing-lot__title">{line.productName ?? line.productCode ?? "Hàng trả lại"} · lô {line.lotCode}</p>
                    <p>{num(line.returnedKg, "kg")}</p>
                    <Badge text={line.outcome === "BackForSale" ? "Bán lại" : "Bỏ đi"} tone={line.outcome === "BackForSale" ? "success" : "neutral"} />
                  </div>
                ))}
              </div>
            </Section>
            <ReturnLots row={row} />
            <div className="button-stack">
              {mayViewInvoice && <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/manage/invoices/${row.invoiceId}`)}>Xem hóa đơn {row.invoiceCode}</Button>}
              {owner && <CancelSalesReturn key={row.id} row={row} onCancelled={detail.setData} onStale={reload} />}
            </div>
          </>
        )}
      </Loadable>
    </ManagePage>
  );
}

function ReturnFacts({ row }: { row: SalesReturnDetail }) {
  return <Facts items={[
    ["Trạng thái", <SalesReturnBadge statusId={row.statusId} />],
    ["Hóa đơn", row.invoiceCode], ["Đơn đặt hàng", row.salesOrder?.code], ["Khiếu nại", row.qualityClaim?.code],
    ["Khách hàng", row.customer?.name], ["Vùng", row.zoneCode], ["Ngày trả hàng", date(row.returnDate)], ["Người lập", row.recordedBy.name],
    ["Lý do trả hàng", row.reason], ["Giá trị trả hàng", money(row.value)], ["Trừ vào công nợ", money(row.debtPart ?? row.value)],
    ["Tiền trả lại khách", row.refundPart ? money(row.refundPart) : null], ["Phiếu chi", row.voucherCode],
    ["Khối lượng trả", num(row.lines.reduce((total, line) => total + line.returnedKg, 0), "kg")],
    ["Đem bán lại", num(row.backForSaleKg, "kg")], ["Bỏ đi", num(row.discardedKg, "kg")],
    ["Hủy lúc", row.cancelledAt ? dateTime(row.cancelledAt) : null], ["Lý do hủy", row.cancelReason],
  ]} />;
}

function ReturnLots({ row }: { row: SalesReturnDetail }) {
  if (!row.lots?.length) return null;
  const recorded = row.statusId === SALES_RETURN_STATUS.recorded;
  return (
    <Section title="Lô đem bán lại">
      <div className="form">
        {row.lots.map((lot) => (
          <Facts key={lot.harvestLotId} items={[
            ["Lô", lot.lotCode], ["Còn lại hiện tại", num(lot.remainingKg, "kg")],
            ["Còn lại nếu hủy phiếu", recorded ? num(lot.remainingAfterCancelKg, "kg") : null],
            ["Cảnh báo", recorded && lot.remainingAfterCancelKg < 0 ? <Badge text="Tồn âm nếu hủy" tone="warning" /> : null],
          ]} />
        ))}
      </div>
    </Section>
  );
}
