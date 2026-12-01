import type {
  InvoiceClaimBlock, QualityClaimOffer, QualityClaimRow, QualityClaimSending, QualityClaimStatusFilter,
} from "@/features/claims/models/QualityClaim";
import type { Label } from "@/models/UI";

import { money } from "@/utils/format";

/**
 * Mã trạng thái của khiếu nại trong danh mục Status (STD-QUALITY-CLAIM). Phản hồi rồi thì không đổi được (BR-CLAIM-02).
 * HTX chấp nhận thì khiếu nại sang `offerMade` (đã đề xuất, chờ thương lái trả lời); thương lái đồng ý thì `accepted`, không đồng ý thì
 * `offerDeclined`; HTX lập phiếu trả hàng hoặc giảm giá theo đề xuất đã đồng ý thì `resolved`.
 */
export const CLAIM_STATUS = { awaiting: 3701, rejected: 3702, accepted: 3703, offerMade: 3704, offerDeclined: 3705, resolved: 3706 } as const;

/** Hóa đơn bán đã hủy (STD-SALES-INVOICE). */
export const INVOICE_CANCELLED = 3502;

/** Trạng thái giao tin nhắn cho thương lái (STD-MESSAGE-DELIVERY). */
const DELIVERY = { sending: 1601, sent: 1602, notSent: 1603 } as const;

/** Tin nhắn không gửi được: HTX cần gọi điện báo (GFR-06). */
export const SENDING_NOT_SENT = DELIVERY.notSent;

export const OFFER_TEXT: Record<QualityClaimOffer, string> = {
  ReturnAllGoods: "Trả lại toàn bộ hàng của hóa đơn",
  PriceCutWholeInvoice: "Giảm giá cả hóa đơn",
};

/** Đề xuất của HTX thành câu: "Giảm giá 500.000 đ cho cả hóa đơn" hoặc "Trả lại toàn bộ hàng của hóa đơn". */
export const offerText = (offer: QualityClaimOffer, amount: number | null) =>
  offer === "PriceCutWholeInvoice" && amount !== null ? `Giảm giá ${money(amount)} cho cả hóa đơn` : OFFER_TEXT[offer];

export const STATUS_FILTERS: [QualityClaimStatusFilter, string][] = [
  ["all", "Tất cả"],
  ["awaiting", "Chờ phản hồi"],
  ["accepted", "Đã đồng ý đề xuất"],
  ["rejected", "Đã từ chối"],
];

export const STATUS_FOR: Record<QualityClaimStatusFilter, number | null> = {
  all: null,
  awaiting: CLAIM_STATUS.awaiting,
  accepted: CLAIM_STATUS.accepted,
  rejected: CLAIM_STATUS.rejected,
};

/** Nhãn trạng thái của khiếu nại: luôn có chữ, không chỉ dựa vào màu. Thương lái thấy "Chờ bạn trả lời" khi HTX đã đề xuất. */
export function claimStatus(c: { statusId: number; status: string }, forTrader = false): Label {
  switch (c.statusId) {
    case CLAIM_STATUS.awaiting: return { text: "Chờ phản hồi", tone: "warning" };
    case CLAIM_STATUS.offerMade: return forTrader ? { text: "Chờ bạn trả lời", tone: "warning" } : { text: "Chờ thương lái trả lời", tone: "neutral" };
    case CLAIM_STATUS.accepted: return { text: "Đã đồng ý đề xuất", tone: "success" };
    case CLAIM_STATUS.offerDeclined: return { text: "Không đồng ý đề xuất", tone: "neutral" };
    case CLAIM_STATUS.resolved: return { text: "Đã xử lý", tone: "success" };
    case CLAIM_STATUS.rejected: return { text: "Đã từ chối", tone: "neutral" };
    default: return { text: c.status, tone: "neutral" };
  }
}

const CHANNEL_TEXT: Record<string, string> = { InApp: "Thông báo trong ứng dụng", Sms: "Tin nhắn SMS", ZaloOa: "Zalo OA" };

export const channelText = (s: QualityClaimSending) => CHANNEL_TEXT[s.channel] ?? s.channel;

/** Kết quả gửi phản hồi cho thương lái. Hồ sơ không có số điện thoại thì không gửi được: HTX cần gọi điện báo. */
export function sendingStatus(s: QualityClaimSending): Label {
  switch (s.deliveryStatusId) {
    case DELIVERY.sent: return { text: "Đã gửi", tone: "success" };
    case DELIVERY.notSent: return { text: s.phoneNumber ? "Không gửi được" : "Không gửi được: hồ sơ chưa có số điện thoại", tone: "danger" };
    case DELIVERY.sending: return { text: "Đang gửi", tone: "neutral" };
    default: return { text: "Chưa rõ", tone: "neutral" };
  }
}

/**
 * Hóa đơn không gửi khiếu nại được nữa, theo các khiếu nại của mình, cùng luật server dùng khi chặn (MSG-GEN-09):
 * khiếu nại đã xử lý bằng trả lại toàn bộ hàng là hóa đơn đã trả hàng; khiếu nại chờ HTX phản hồi hoặc chờ mình trả lời đề xuất
 * thì chưa gửi khiếu nại mới được. Phiếu trả hàng HTX lập không qua khiếu nại thì app không biết, server vẫn chặn lúc gửi.
 */
export function claimBlocks(claims: QualityClaimRow[]): Map<string, InvoiceClaimBlock> {
  const blocks = new Map<string, InvoiceClaimBlock>();
  claims.forEach((c) => {
    if (c.statusId === CLAIM_STATUS.resolved && c.offer === "ReturnAllGoods") blocks.set(c.invoice.id, { reason: "returned", claimId: c.id });
    else if ((c.statusId === CLAIM_STATUS.awaiting || c.statusId === CLAIM_STATUS.offerMade) && blocks.get(c.invoice.id)?.reason !== "returned")
      blocks.set(c.invoice.id, { reason: "waiting", claimId: c.id });
  });
  return blocks;
}

/** Câu giải thích khi hóa đơn không gửi khiếu nại được. */
export const CLAIM_BLOCK_TEXT: Record<InvoiceClaimBlock["reason"], string> = {
  returned: "Hóa đơn này đã trả hàng nên không gửi khiếu nại được nữa.",
  waiting: "Hóa đơn này đang có một khiếu nại chưa xong. Mở khiếu nại đó để xem; trả lời xong mới gửi khiếu nại mới được.",
};
