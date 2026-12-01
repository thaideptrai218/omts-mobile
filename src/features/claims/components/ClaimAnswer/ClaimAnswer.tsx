import type { QualityClaimView, TraderQualityClaimView } from "@/features/claims/models/QualityClaim";

import { Section } from "@/components/Section/Section";
import { dateTime } from "@/utils/format";
import { CLAIM_STATUS, offerText } from "@/features/claims/utils/claimText";

/** Bước tiếp theo sau đề xuất, theo người xem: thương lái hay nhân viên HTX. */
const NEXT_STEP: Record<number, { trader: string; staff: string }> = {
  [CLAIM_STATUS.offerMade]: {
    trader: "HTX chờ bạn trả lời. Đồng ý hoặc không đồng ý ở phần bên dưới.",
    staff: "Đang chờ thương lái đồng ý hoặc không đồng ý. Hóa đơn và công nợ chưa thay đổi.",
  },
  [CLAIM_STATUS.accepted]: {
    trader: "Bạn đã đồng ý. HTX sẽ lập phiếu trả hàng hoặc giảm giá; hóa đơn và công nợ chỉ thay đổi khi phiếu được lập.",
    staff: "Thương lái đã đồng ý. Lập phiếu trả hàng hoặc giảm giá cho hóa đơn này trên bản web.",
  },
  [CLAIM_STATUS.offerDeclined]: {
    trader: "Bạn đã không đồng ý. Hóa đơn và công nợ không đổi. Gọi HTX để trao đổi thêm, hoặc gửi khiếu nại mới cho hóa đơn.",
    staff: "Thương lái không đồng ý. Hóa đơn và công nợ không đổi; thương lái có thể gửi khiếu nại mới.",
  },
  [CLAIM_STATUS.resolved]: {
    trader: "Đã xử lý: HTX đã lập phiếu trả hàng hoặc giảm giá cho hóa đơn theo đề xuất bạn đồng ý.",
    staff: "Đã xử lý: phiếu trả hàng hoặc giảm giá theo đề xuất đã được lập.",
  },
};

/**
 * Phản hồi của HTX (CLAIM-02, BR-CLAIM-02): chưa trả lời; từ chối kèm lý do; hoặc đề xuất trả hàng hay giảm giá, rồi câu trả lời của
 * thương lái và bước tiếp theo. Đề xuất và câu trả lời không đổi hóa đơn hay công nợ: trả hàng (CLAIM-03) hoặc giảm giá (SALE-07) làm sau
 * khi thương lái đồng ý.
 */
export function ClaimAnswer({ claim, forTrader }: { claim: QualityClaimView | TraderQualityClaimView; forTrader: boolean }) {
  const { statusId, offer, offerAmount, response, answer } = claim;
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
  const next = NEXT_STEP[statusId];
  return (
    <Section title="Phản hồi của HTX">
      <div className="card claim-card">
        <p className="claim-card__title">{rejected ? "Không chấp nhận khiếu nại" : "Chấp nhận khiếu nại"}</p>
        {!rejected && offer && (
          <p>
            HTX đề xuất: <strong>{offerText(offer, offerAmount)}</strong>
          </p>
        )}
        {response?.note && (
          <p className="claim-text">
            {rejected ? "Lý do" : "Lời nhắn của HTX"}: {response.note}
          </p>
        )}
        {response && <p className="claim-card__meta">HTX trả lời lúc {dateTime(response.respondedAt)}</p>}
        {answer && (
          <>
            <p className="claim-card__meta">
              {forTrader ? "Bạn" : "Thương lái"} trả lời lúc {dateTime(answer.answeredAt)}
            </p>
            {answer.note && (
              <p className="claim-text">
                {forTrader ? "Lời nhắn của bạn" : "Lời nhắn của thương lái"}: {answer.note}
              </p>
            )}
          </>
        )}
        {next && <p className="claim-card__meta">{forTrader ? next.trader : next.staff}</p>}
      </div>
    </Section>
  );
}
