import type { QualityClaimView, TraderQualityClaimView } from "@/features/claims/models/QualityClaim";

import { Section } from "@/components/Section/Section";
import { dateTime, money } from "@/utils/format";
import { CLAIM_STATUS, offerText } from "@/features/claims/utils/claimText";

/** Bước tiếp theo theo trạng thái và người xem (BF-05.1). `returned`: khiếu nại thống nhất bằng trả hàng. */
function nextStep(statusId: number, returned: boolean, amount: string, forTrader: boolean): string | null {
  switch (statusId) {
    case CLAIM_STATUS.offerMade:
      return forTrader
        ? "HTX chờ bạn chọn: trả lại hàng, hoặc đề nghị một mức giảm giá (tối đa 50% tổng hóa đơn). Trả lời ở phần bên dưới."
        : "Đang chờ thương lái chọn trả hàng hoặc đề nghị mức giảm giá; không đồng ý thì thương lái trả hàng. Hóa đơn và công nợ chưa đổi.";
    case CLAIM_STATUS.priceCutRequested:
      return forTrader
        ? `Bạn đã đề nghị ${amount}. Đang chờ HTX đồng ý hoặc đề nghị mức khác.`
        : `Thương lái đề nghị ${amount}. Đồng ý, hoặc đề nghị mức khác ở nút bên dưới.`;
    case CLAIM_STATUS.accepted:
      if (returned) {
        return forTrader
          ? "Hai bên đã thống nhất trả hàng. Mang hàu về trả HTX; HTX xem hàng rồi lập phiếu trả hàng, công nợ đổi khi phiếu được lập."
          : "Đã thống nhất trả hàng. Khi hàu về, bấm \"Nhận hàng trả về\" để xem từng dòng bán lại hay bỏ và lập phiếu trả hàng.";
      }
      return forTrader
        ? `Hai bên đã thống nhất ${amount}. HTX sẽ ghi giảm giá vào hóa đơn và gửi lại hóa đơn cho bạn.`
        : `Đã thống nhất ${amount}. Bấm "Ghi giảm giá vào hóa đơn" để trừ vào hóa đơn.`;
    // Chỉ còn ở khiếu nại cũ: từ 01/12/2026 không đồng ý là trả hàng (khiếu nại thành Đã chấp nhận với phương án trả hàng). Khiếu nại cũ kết thúc
    // ở đây, không có phiếu trả hàng hay giảm giá; khiếu nại mới chỉ gửi được khi hóa đơn còn trong hạn khiếu nại.
    case CLAIM_STATUS.offerDeclined:
      return forTrader
        ? "Bạn đã không đồng ý đề xuất của HTX. Khiếu nại này đã kết thúc, hóa đơn và công nợ giữ nguyên. Gọi HTX để trao đổi thêm, hoặc gửi khiếu nại mới nếu hóa đơn còn trong hạn khiếu nại."
        : "Thương lái đã không đồng ý đề xuất. Khiếu nại này đã kết thúc, hóa đơn và công nợ giữ nguyên; thương lái gửi được khiếu nại mới nếu hóa đơn còn trong hạn khiếu nại.";
    case CLAIM_STATUS.resolved:
      return forTrader ? "Đã xử lý xong: HTX đã lập phiếu trả hàng hoặc giảm giá cho hóa đơn." : "Đã xử lý xong.";
    default:
      return null;
  }
}

/**
 * Phản hồi của HTX (CLAIM-02, BF-05.1): chưa trả lời; từ chối kèm lý do; hoặc chấp nhận, rồi phương án đang có (gợi ý của HTX, mức thương lái đề nghị,
 * hay phương án đã thống nhất) và bước tiếp theo. Khi đã xử lý, nhân viên thấy phiếu trả hàng hoặc giảm giá và phần HTX còn nợ lại thương lái.
 */
export function ClaimAnswer({ claim, forTrader }: { claim: QualityClaimView | TraderQualityClaimView; forTrader: boolean }) {
  const { statusId, offer, offerAmount, response } = claim;
  if (statusId === CLAIM_STATUS.awaiting) {
    return (
      <Section title="Phản hồi của HTX">
        <p className="card claim-card__meta">
          {forTrader
            ? "HTX chưa trả lời. Bạn sẽ nhận thông báo và tin nhắn khi HTX phản hồi."
            : "Chưa phản hồi. Quản lý vùng kiểm tra hàng, rồi Chủ HTX trả lời thương lái."}
        </p>
      </Section>
    );
  }
  const rejected = statusId === CLAIM_STATUS.rejected;
  const current = offer ? offerText(offer, offerAmount) : null;
  const label = statusId === CLAIM_STATUS.priceCutRequested ? "Thương lái đề nghị" : statusId === CLAIM_STATUS.offerMade ? "HTX đề nghị" : "Phương án";
  const next = nextStep(statusId, offer === "ReturnAllGoods", current?.toLowerCase() ?? "mức giảm", forTrader);
  const resolution = "resolution" in claim ? claim.resolution : null;
  return (
    <Section title="Phản hồi của HTX">
      <div className="card claim-card">
        <p className="claim-card__title">{rejected ? "Không chấp nhận khiếu nại" : "Chấp nhận khiếu nại"}</p>
        {!rejected && (
          <p>
            {label}: <strong>{current ?? "chưa có, thương lái tự chọn"}</strong>
          </p>
        )}
        {response?.note && (
          <p className="claim-text">
            {rejected ? "Lý do" : "Lời nhắn của HTX"}: {response.note}
          </p>
        )}
        {response && <p className="claim-card__meta">HTX trả lời lúc {dateTime(response.respondedAt)}</p>}
        {resolution && (
          <p>
            {resolution.kind === "Return" ? "Phiếu trả hàng" : "Phiếu giảm giá"} <strong>{resolution.code}</strong>: {money(resolution.amount)}, trừ vào công nợ{" "}
            {money(resolution.debtPart)}
            {resolution.refundPart > 0 ? `, đã trả tiền ${money(resolution.refundPart)}` : ""}.
          </p>
        )}
        {next && <p className="claim-card__meta">{next}</p>}
      </div>
    </Section>
  );
}
