import type { PurchaseEstimateDraft, PurchaseFilter, PurchaseRequest, TraderPurchaseRequest } from "@/features/sales/models/PurchaseRequest";
import type { Tone } from "@/models/UI";
import { Button } from "zmp-ui";
import { Badge } from "@/components/Badge/Badge";
import { Facts } from "@/components/Facts/Facts";
import { PURCHASE_STATUS, proposalEstimate } from "@/features/sales/services/salesService";
import { date, dateTime, money, num } from "@/utils/format";

export const PURCHASE_FILTERS: [PurchaseFilter, string][] = [["all", "Tất cả"], ["awaitingResponse", "Chờ phản hồi"], ["awaitingTraderAgreement", "Chờ thương lái đồng ý"], ["accepted", "Đã chấp nhận"], ["ordered", "Đã đặt hàng"], ["declined", "Từ chối"], ["cancelled", "Đã hủy"]];
const STATUS: Record<number, [string, Tone]> = {
  [PURCHASE_STATUS.awaitingResponse]: ["Chờ HTX phản hồi", "warning"], [PURCHASE_STATUS.accepted]: ["HTX đã chấp nhận", "success"],
  // Chủ HTX đã lập đơn đặt hàng từ yêu cầu (như tin MSG-ORDER-04 "Đã đặt hàng"): yêu cầu kết thúc, đơn đi tiếp.
  [PURCHASE_STATUS.ordered]: ["Đã đặt hàng", "success"],
  [PURCHASE_STATUS.declined]: ["HTX từ chối", "danger"], [PURCHASE_STATUS.cancelled]: ["Đã hủy", "neutral"],
  [PURCHASE_STATUS.awaitingStaff]: ["Chờ xác nhận nhân lực", "warning"],
  [PURCHASE_STATUS.awaitingTraderAgreement]: ["Chờ thương lái đồng ý", "warning"],
};
export function PurchaseBadge({ statusId, fulfilled = false }: { statusId: number; fulfilled?: boolean }) {
  const [text, tone] = fulfilled ? ["Đã giao đủ", "success" as const] : STATUS[statusId] ?? ["Trạng thái khác", "neutral"]; return <Badge text={text} tone={tone} />;
}
/** Câu ước tính (quyết định 29/11/2026): số kg = số lồng × kg một lồng, thành tiền theo giá mỗi kg. Chỉ để xem sản lượng, kg bán thật cân ở cảng. */
export const estimateText = (kg: number, kgPerCage: number, amount: number | null) =>
  `Khoảng ${num(kg, "kg")} (${num(kgPerCage, "kg")} mỗi lồng)${amount != null ? ` · thành tiền khoảng ${money(amount)}` : ""}`;

/** Dòng ước tính dưới ô số lồng của form; không hiện gì khi chưa đủ số để tính. */
export function EstimateHint({ estimate, kgPerCage }: { estimate: PurchaseEstimateDraft | null; kgPerCage: number | null | undefined }) {
  return estimate && kgPerCage ? <p className="form__hint" role="status">{estimateText(estimate.kg, kgPerCage, estimate.amount)}. Kg bán thật cân ở cảng.</p> : null;
}

/** Điều kiện số lồng · giá mỗi kg · ngày nhận, viết gọn. */
export const termsText = (cages: number, pricePerKg: number | null, pickupDate: string) =>
  `${num(cages, "lồng")}${pricePerKg != null ? ` · ${money(pricePerKg)}/kg` : ""} · nhận ${date(pickupDate)}`;

export function PurchaseFacts({ row }: { row: PurchaseRequest | TraderPurchaseRequest }) {
  const staffing = "staffing" in row ? row.staffing : null;
  const proposed = proposalEstimate(row);
  return <Facts items={[
    ["Mã yêu cầu", row.code], ["Thương lái", "customer" in row ? row.customer.name : null], ["Trạng thái", <PurchaseBadge key="status" statusId={row.statusId} fulfilled={row.fulfilled} />],
    ["Sản phẩm", row.productName],
    ["Điều kiện hiện tại", termsText(row.agreedCages, row.agreedPricePerKg, row.agreedPickupDate ?? row.pickupDate)],
    ["Ước tính", row.estimate ? estimateText(row.estimate.kg, row.estimate.kgPerCage, row.estimate.amount) : null],
    ["HTX đề xuất", row.proposal ? `${termsText(row.proposal.cages, row.proposal.pricePerKg, row.proposal.pickupDate)}${row.proposal.agreedAt ? " · thương lái đã đồng ý" : " · chờ thương lái trả lời"}` : null],
    ["Ước tính theo đề xuất", proposed ? estimateText(proposed.kg, proposed.kgPerCage, proposed.amount) : null],
    ["Lời nhắn đề xuất", row.proposal?.note],
    ["Thương lái gửi lại", row.counter ? `${dateTime(row.counter.counteredAt)}${row.counter.note ? ` · ${row.counter.note}` : ""}` : null],
    ["Người lập", row.placedByCooperative ? "Chủ HTX lập thay khách" : null],
    ["Ghi chú", row.note], ["Số lồng HTX nhận đơn", row.response?.acceptedCages != null ? num(row.response.acceptedCages, "lồng") : null],
    ["Ngày nhận HTX xác nhận", row.response?.pickupDate ? date(row.response.pickupDate) : null],
    ["Ngày làm dự kiến", staffing ? date(staffing.workDate) : null],
    ["Xác nhận nhân lực", staffing ? `${staffing.approvedEmployees}/${staffing.requiredEmployees} người đã đồng ý` : null],
    ["Cho trả sau", row.response?.payLaterAgreed != null ? (row.response.payLaterAgreed ? "Có" : "Không") : null],
    ["Phản hồi HTX", row.response?.note], ["Phản hồi lúc", row.response ? dateTime(row.response.respondedAt) : null],
    ["Lý do hủy", row.cancelReason], ["Hủy lúc", row.cancelledAt ? dateTime(row.cancelledAt) : null], ["Gửi lúc", dateTime(row.sentAt)],
  ]} />;
}
export function PurchasePager({ page, total, onChange }: { page: number; total: number; onChange: (page: number) => void }) {
  if (total <= 20) return null;
  return <div className="pager"><Button variant="secondary" disabled={page === 1} onClick={() => onChange(page - 1)}>Trước</Button><span>{page}/{Math.ceil(total / 20)}</span><Button variant="secondary" disabled={page * 20 >= total} onClick={() => onChange(page + 1)}>Sau</Button></div>;
}
