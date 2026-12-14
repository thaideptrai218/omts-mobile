import type { SalesOrderView } from "@/features/sales/models/SalesOrder";
import { useAtomValue } from "jotai";
import { useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { harvestPlansOfOrder } from "@/features/farming/services/harvestPlanService";
import CancelOrder from "@/features/sales/components/CancelOrder/CancelOrder";
import OrderActions from "@/features/sales/components/OrderActions/OrderActions";
import OrderHarvestPlans from "@/features/sales/components/OrderHarvestPlans/OrderHarvestPlans";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { INVOICE_STATUS } from "@/features/sales/services/invoiceService";
import { getSalesOrder } from "@/features/sales/services/salesOrderService";
import { lineQuantityText, orderProgressText, orderStatus, SOURCE_TEXT } from "@/features/sales/utils/salesOrderText";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, money, num } from "@/utils/format";
import { statusLabel } from "@/utils/labels";
import { hasPermissionAction } from "@/utils/permissionAction";
import "@/features/sales/styles/sales.scss";

/** Chi tiết một đơn đặt hàng (`/manage/sales-orders/:id`): khách, hàng đặt, kế hoạch thu hoạch, tiền và tiến độ giao; lập hóa đơn, sửa, kết thúc và hủy đơn. */
export default function SalesOrderDetailPage() { return <SalesGate mode="orders"><OrderDetail /></SalesGate>; }

function OrderDetail() {
  const { id = "" } = useParams();
  const order = useLoad(() => getSalesOrder(id), [id]);
  const permissions = useAtomValue(permissionsAtom);
  const seesPlans = hasPermissionAction(permissions, "HARVEST_PLANS", "View");
  return (
    <ManagePage title={order.data ? `Đơn ${order.data.code}` : "Đơn đặt hàng"}>
      <Loadable data={order.data} error={order.error} reload={() => void order.reload()}>
        {(value) => (
          <div className="form">
            <OrderFacts order={value} />
            {seesPlans && <OrderPlans order={value} canCreate={hasPermissionAction(permissions, "HARVEST_PLANS", "Create") && value.allowedActions.includes("PlanHarvest")} />}
            <OrderLines order={value} />
            <OrderMoney order={value} />
            {value.invoices.length > 0 && <OrderInvoices order={value} />}
            <OrderActions order={value} onChanged={order.setData} onFailed={() => void order.reload()} />
            <CancelOrder order={value} onCancelled={order.setData} onFailed={() => void order.reload()} />
          </div>
        )}
      </Loadable>
    </ManagePage>
  );
}

function OrderFacts({ order }: { order: SalesOrderView }) {
  const status = orderStatus(order.statusId, order.status);
  const customer = order.customer ? `${order.customer.name}${order.customer.phoneNumber ? ` · ${order.customer.phoneNumber}` : ""}` : "Khách lẻ";
  return (
    <Facts items={[
      ["Trạng thái", <Badge key="status" text={status.text} tone={status.tone} />],
      ["Khách hàng", customer],
      ["Đặt lúc", dateTime(order.orderedAt)],
      ["Hẹn lấy hàng", order.pickupAt ? dateTime(order.pickupAt) : null],
      ["Nguồn đặt", SOURCE_TEXT[order.source] ?? order.source],
      ["Người nhận đặt", order.receivedBy.name],
      ["Tiến độ", orderProgressText(order)],
      ["Ghi chú", order.note],
      ["Lý do hủy", order.cancelReason],
    ]} />
  );
}

/** Tạo đơn chưa sinh kế hoạch nào, vì phải có người chọn thu ở bè nào: Chủ HTX lập ngay tại đây. */
function OrderPlans({ order, canCreate }: { order: SalesOrderView; canCreate: boolean }) {
  const plans = useLoad(() => harvestPlansOfOrder(order.id), [order.id]);
  return (
    <OrderHarvestPlans salesOrderId={order.id} salesOrderCode={order.code} plans={plans.data} error={plans.error} reload={() => void plans.reload()}
      canCreate={canCreate} nextStep="mỗi bè sẽ có kế hoạch ngày làm để mời người." />
  );
}

function OrderLines({ order }: { order: SalesOrderView }) {
  return (
    <Section title="Hàng đặt">
      <div className="form">
        {order.lines.map((line) => (
          <div key={line.id} className="card form">
            <p className="weighing-lot__title">{line.productName}</p>
            <p>{lineQuantityText(line)} × {money(line.unitPrice)}/{line.unitName} = {money(line.amount)}</p>
            {line.unitPrice !== line.listPrice && <p className="form__hint">Giá niêm yết {money(line.listPrice)} mỗi {line.unitName}.</p>}
            {!!line.vatAmount && <p className="form__hint">Thuế GTGT{line.vatRateName ? ` ${line.vatRateName}` : ""}: {money(line.vatAmount)}</p>}
            {line.deliveredQuantity > 0 && <p className="form__hint">Đã giao {num(line.deliveredQuantity, line.unitName)}.</p>}
            {line.note && <p className="form__hint">{line.note}</p>}
          </div>
        ))}
      </div>
    </Section>
  );
}

function OrderMoney({ order }: { order: SalesOrderView }) {
  return (
    <Section title="Tiền của đơn">
      <Facts items={[
        ["Tiền hàng", money(order.subtotal)],
        ["Thuế GTGT", order.vatTotal ? money(order.vatTotal) : null],
        ["Giảm giá", order.discount > 0 ? money(order.discount) : null],
        ["Khách cần trả", money(order.total)],
        ["Đã lập hóa đơn", order.invoicedTotal > 0 ? money(order.invoicedTotal) : null],
        ["Khách đã trả", order.customerPaid > 0 ? money(order.customerPaid) : null],
      ]} />
    </Section>
  );
}

function OrderInvoices({ order }: { order: SalesOrderView }) {
  const navigate = useNavigate();
  return (
    <Section title="Hóa đơn của đơn">
      <Rows>
        {order.invoices.map((invoice) => (
          <Row key={invoice.id} title={invoice.code} meta={dateTime(invoice.invoicedAt)} value={money(invoice.total)}
            badge={<Badge text={statusLabel(invoice.status).text} tone={invoice.statusId === INVOICE_STATUS.cancelled ? "neutral" : "success"} />}
            onClick={() => navigate(`/manage/invoices/${invoice.id}`)} />
        ))}
      </Rows>
    </Section>
  );
}
