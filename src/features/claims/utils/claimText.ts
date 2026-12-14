import type {
  InvoiceClaimBlock, QualityClaimOffer, QualityClaimRound, QualityClaimRow, QualityClaimSending, QualityClaimStatusFilter,
} from "@/features/claims/models/QualityClaim";
import type { Label } from "@/models/UI";

import { date, money, todayIso } from "@/utils/format";

/**
 * Mã trạng thái của khiếu nại trong danh mục Status (STD-QUALITY-CLAIM). Phản hồi rồi thì không đổi được (BR-CLAIM-02).
 * HTX chấp nhận thì khiếu nại sang `offerMade` (đã đề xuất, chờ thương lái trả lời); thương lái đồng ý thì `accepted`, không đồng ý thì
 * `offerDeclined`; HTX lập phiếu trả hàng hoặc giảm giá theo đề xuất đã đồng ý thì `resolved`. Thương lái đề nghị một mức giảm thì `priceCutRequested`,
 * chờ HTX đồng ý hoặc đề nghị lại (BF-05.1, chốt 01/12/2026).
 */
export const CLAIM_STATUS = { awaiting: 3701, rejected: 3702, accepted: 3703, offerMade: 3704, offerDeclined: 3705, resolved: 3706, priceCutRequested: 3707 } as const;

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

/** Mức giảm lớn nhất của một hóa đơn: một nửa tổng tiền, làm tròn xuống tới đồng (chốt 01/12/2026), như backend. */
export const maxPriceCut = (invoiceTotal: number) => Math.floor(invoiceTotal / 2);

/** Đề xuất của HTX thành câu: "Giảm giá 500.000 đ cho cả hóa đơn" hoặc "Trả lại toàn bộ hàng của hóa đơn". */
export const offerText = (offer: QualityClaimOffer, amount: number | null) =>
  offer === "PriceCutWholeInvoice" && amount !== null ? `Giảm giá ${money(amount)} cho cả hóa đơn` : OFFER_TEXT[offer];

export const STATUS_FILTERS: [QualityClaimStatusFilter, string][] = [
  ["all", "Tất cả"],
  ["awaiting", "Chờ phản hồi"],
  ["priceCut", "Chờ duyệt giá"],
  ["offerMade", "Chờ thương lái"],
  ["accepted", "Chờ xử lý"],
  ["rejected", "Đã từ chối"],
];

export const STATUS_FOR: Record<QualityClaimStatusFilter, number | null> = {
  all: null,
  awaiting: CLAIM_STATUS.awaiting,
  priceCut: CLAIM_STATUS.priceCutRequested,
  offerMade: CLAIM_STATUS.offerMade,
  accepted: CLAIM_STATUS.accepted,
  rejected: CLAIM_STATUS.rejected,
};

/** Nhãn trạng thái của khiếu nại: luôn có chữ, không chỉ dựa vào màu. Thương lái thấy "Chờ bạn trả lời" khi HTX đã đề xuất. */
export function claimStatus(c: { statusId: number; status: string }, forTrader = false): Label {
  switch (c.statusId) {
    case CLAIM_STATUS.awaiting: return { text: "Chờ phản hồi", tone: "warning" };
    case CLAIM_STATUS.offerMade: return forTrader ? { text: "Chờ bạn trả lời", tone: "warning" } : { text: "Chờ thương lái trả lời", tone: "neutral" };
    case CLAIM_STATUS.priceCutRequested: return forTrader ? { text: "Chờ HTX duyệt giá", tone: "neutral" } : { text: "Chờ bạn duyệt giá", tone: "warning" };
    case CLAIM_STATUS.accepted: return { text: "Đã thống nhất, chờ xử lý", tone: "success" };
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
/** Khiếu nại chưa xong: chờ HTX, chờ thương lái, hoặc đang trao đổi mức giảm. Hóa đơn của nó chưa nhận khiếu nại mới. */
const OPEN = new Set<number>([CLAIM_STATUS.awaiting, CLAIM_STATUS.offerMade, CLAIM_STATUS.priceCutRequested]);

export function claimBlocks(claims: QualityClaimRow[]): Map<string, InvoiceClaimBlock> {
  const blocks = new Map<string, InvoiceClaimBlock>();
  claims.forEach((c) => {
    if (c.statusId === CLAIM_STATUS.resolved && c.offer === "ReturnAllGoods") blocks.set(c.invoice.id, { reason: "returned", claimId: c.id });
    else if (OPEN.has(c.statusId) && blocks.get(c.invoice.id)?.reason !== "returned")
      blocks.set(c.invoice.id, { reason: "waiting", claimId: c.id });
  });
  return blocks;
}

/** CLAIM-01: chỉ quyết định có thể gửi khi đã đọc được các khiếu nại của thương lái. */
export function invoiceClaimOption(invoiceId: string, deadline: string | undefined, blocks: Map<string, InvoiceClaimBlock> | null) {
  if (!blocks) return { kind: "pending" } as const;
  const block = blocks.get(invoiceId);
  if (block) return { kind: "blocked", block } as const;
  return { kind: claimWindowOver(deadline) ? "late" : "ready" } as const;
}

/** Đã qua hạn gửi khiếu nại của hóa đơn chưa (HTX đặt số ngày, cả ngày cuối vẫn gửi được). Không có hạn thì coi như còn. */
export function claimWindowOver(deadline: string | undefined, today = todayIso()) {
  return !!deadline && today > deadline;
}

export function claimWindowOverText(deadline: string | undefined) {
  return `Đã quá hạn gửi khiếu nại (hạn đến hết ngày ${date(deadline)}). Hàng có vấn đề thì bạn liên hệ HTX.`;
}

/** Câu giải thích khi hóa đơn không gửi khiếu nại được. */
export const CLAIM_BLOCK_TEXT: Record<InvoiceClaimBlock["reason"], string> = {
  returned: "Hóa đơn này đã trả hàng nên không gửi khiếu nại được nữa.",
  waiting: "Hóa đơn này đang có một khiếu nại chưa xong. Mở khiếu nại đó để xem; trả lời xong mới gửi khiếu nại mới được.",
};

/**
 * Một lượt trao đổi thành câu theo người đọc (BF-05.1): "Bạn đề nghị giảm 100.000 đ", "HTX đề nghị lại: giảm 60.000 đ"…
 * `forTrader` đổi "Bạn" và "Thương lái" cho đúng người đang xem.
 */
export function roundText(r: QualityClaimRound, forTrader: boolean): string {
  const trader = forTrader ? "Bạn" : "Thương lái";
  const htx = forTrader ? "HTX" : "Bạn";
  const offer = r.offer ? offerText(r.offer, r.amount).toLowerCase() : null;
  switch (r.step) {
    case "Accepted": return `${htx} chấp nhận khiếu nại, để ${trader.toLowerCase()} chọn trả hàng hay giảm giá.`;
    case "ChoseReturn": return `${trader} chọn trả lại toàn bộ hàng.`;
    case "ProposedPriceCut": return `${trader} đề nghị ${offer ?? "giảm giá"}.`;
    case "ApprovedPriceCut": return `${htx} đồng ý ${offer ?? "mức giảm"}.`;
    case "Countered": return offer ? `${htx} đề nghị lại: ${offer}.` : `${htx} chưa đồng ý mức giảm, mời ${trader.toLowerCase()} chọn lại.`;
    case "AcceptedOffer": return `${trader} đồng ý: ${offer ?? "gợi ý của HTX"}.`;
    case "Declined": return `${trader} không đồng ý mức giảm, chọn trả lại toàn bộ hàng.`;
  }
}
