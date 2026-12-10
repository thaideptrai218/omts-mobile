import type {
  AcceptQualityClaim,
  AnswerQualityClaimOffer,
  ApproveQualityClaimPriceCut,
  InvoiceClaimBlock,
  ProposeQualityClaimPriceCut,
  QualityClaimDraft,
  QualityClaimSaved,
  QualityClaimsPage,
  QualityClaimView,
  RejectQualityClaim,
  TraderQualityClaimView,
} from "@/features/claims/models/QualityClaim";

import { api } from "@/services/httpClient";
import { claimBlocks } from "@/features/claims/utils/claimText";
import { appendPhoto, shrinkImage } from "@/utils/imageFile";

/** Giới hạn của backend: mô tả (QualityClaim.MaxDescriptionLength), lời nhắn phản hồi, số ảnh và cỡ mỗi ảnh (CLAIM-01 bước 4). */
export const CLAIM_LIMITS = { description: 2000, note: 1000, photos: 10, photoBytes: 10 * 1024 * 1024 } as const;

const PAGE_SIZE = 20;

// ---- Thương lái (CLAIM-01): chỉ hồ sơ khách gắn với tài khoản đang đăng nhập; của người khác trả 404 (BR-ACCOUNT-04).

/** Khiếu nại của tôi, mới nhất trước. */
export const myClaims = (page: number) => api<QualityClaimsPage>(`/api/me/quality-claims?page=${page}&pageSize=${PAGE_SIZE}`);

/**
 * Hóa đơn của tôi không gửi khiếu nại được nữa (đã trả hàng theo khiếu nại, hoặc đang có khiếu nại chưa xong), theo id hóa đơn.
 * Đọc hết các khiếu nại của mình, mỗi lần 100 (tối đa 10 lần), vì API hóa đơn của thương lái không cho biết hai điều này.
 */
export async function myClaimBlocks(): Promise<Map<string, InvoiceClaimBlock>> {
  const claims: QualityClaimsPage["items"] = [];
  let page = 1;
  let total = 0;
  do {
    const found = await api<QualityClaimsPage>(`/api/me/quality-claims?page=${page}&pageSize=100`);
    claims.push(...found.items);
    total = found.total;
    if (found.items.length === 0) break;
    page += 1;
  } while (claims.length < total && page <= 10);
  return claimBlocks(claims);
}

/** Một khiếu nại của tôi, kèm ảnh và phản hồi của HTX. */
export const myClaim = (id: string) => api<TraderQualityClaimView>(`/api/me/quality-claims/${id}`);

/** Lỗi của phiếu khiếu nại trước khi gửi; chuỗi rỗng là hợp lệ. */
export function claimDraftError(draft: QualityClaimDraft): string {
  const description = draft.description.trim();
  if (!description) return "Ghi rõ hàng bị lỗi thế nào (bắt buộc).";
  if (description.length > CLAIM_LIMITS.description) return `Mô tả tối đa ${CLAIM_LIMITS.description} ký tự.`;
  if (draft.photos.length === 0) return "Chụp ít nhất một ảnh hàng bị lỗi.";
  if (draft.photos.length > CLAIM_LIMITS.photos) return `Một khiếu nại có tối đa ${CLAIM_LIMITS.photos} ảnh.`;
  if (draft.photos.some((p) => p.size > CLAIM_LIMITS.photoBytes)) return "Mỗi ảnh tối đa 10 MB. Bỏ ảnh quá lớn rồi chụp lại.";
  return "";
}

/**
 * Thương lái đồng ý đề xuất của HTX (khiếu nại đang "HTX đã đề xuất"), kèm lời nhắn nếu có. Đồng ý chưa đổi hóa đơn hay công nợ:
 * HTX lập phiếu trả hàng hoặc giảm giá sau đó. Đã trả lời rồi thì server trả MSG-GEN-09.
 */
export const acceptOffer = (id: string, body: AnswerQualityClaimOffer) =>
  api<QualityClaimSaved>(`/api/me/quality-claims/${id}/accept-offer`, { method: "POST", body });

/** BF-05.1: thương lái chọn trả lại toàn bộ hàng (dù HTX gợi ý gì). HTX lập phiếu trả hàng khi nhận hàu về. */
export const chooseReturn = (id: string, body: AnswerQualityClaimOffer) =>
  api<QualityClaimSaved>(`/api/me/quality-claims/${id}/choose-return`, { method: "POST", body });

/** BF-05.1: thương lái đề nghị giảm giá cả hóa đơn một số tiền; HTX đồng ý hoặc đề nghị mức khác. */
export const proposePriceCut = (id: string, body: ProposeQualityClaimPriceCut) =>
  api<QualityClaimSaved>(`/api/me/quality-claims/${id}/propose-price-cut`, { method: "POST", body });

/**
 * Thương lái không đồng ý đề xuất của HTX, kèm lời nhắn nếu có (quyết định 01/12/2026): hàng được trả lại, nên khiếu nại thành "Đã chấp nhận" với phương án
 * trả toàn bộ hàng, như khi chọn trả hàng. Hóa đơn và công nợ đổi khi HTX lập phiếu trả hàng lúc nhận hàu về. Trạng thái "Không đồng ý" (3705) chỉ còn ở khiếu nại cũ.
 */
export const declineOffer = (id: string, body: AnswerQualityClaimOffer) =>
  api<QualityClaimSaved>(`/api/me/quality-claims/${id}/decline-offer`, { method: "POST", body });

/**
 * Backend chỉ nhận JPEG hoặc PNG tối đa 10 MB, đọc theo nội dung tệp. Ảnh loại khác (WebP…) hoặc quá lớn được vẽ lại
 * thành JPEG; ảnh đã hợp lệ giữ nguyên.
 */
export function preparePhoto(photo: Blob): Promise<Blob> {
  const accepted = photo.type === "" || photo.type === "image/jpeg" || photo.type === "image/png";
  return shrinkImage(photo, accepted ? CLAIM_LIMITS.photoBytes : 0, 2560);
}

/**
 * CLAIM-01: gửi khiếu nại về một hóa đơn của tôi. Multipart `description` và mỗi ảnh một phần `photos`. Server từ chối
 * (MSG-GEN-09) hóa đơn đã hủy, đã trả hàng hoặc đang có khiếu nại chờ phản hồi; không lưu gì khi tải ảnh lỗi (MSG-GEN-03).
 */
export function submitClaim(invoiceId: string, draft: QualityClaimDraft) {
  const form = new FormData();
  form.append("description", draft.description.trim());
  draft.photos.forEach((photo) => appendPhoto(form, "photos", photo));
  return api<QualityClaimSaved>(`/api/me/sales-invoices/${invoiceId}/quality-claims`, { method: "POST", form });
}

// ---- HTX (CLAIM-02, SCR-CLAIM-02): Chủ HTX phản hồi; Quản lý vùng chỉ xem khiếu nại của hóa đơn trong vùng mình.

/** Khiếu nại chờ phản hồi trước, rồi mới nhất trước. `statusId` null là mọi trạng thái. */
export function searchClaims(statusId: number | null, page: number) {
  const status = statusId === null ? "" : `statusId=${statusId}&`;
  return api<QualityClaimsPage>(`/api/quality-claims?${status}page=${page}&pageSize=${PAGE_SIZE}`);
}

/** Khiếu nại kèm ảnh, hồ sơ thương lái và hóa đơn; vùng không được xem trả 403. */
export const getClaim = (id: string) => api<QualityClaimView>(`/api/quality-claims/${id}`);

/** CLAIM-02.0 (chỉ Chủ HTX): MSG-CLAIM-03 khi hóa đơn đã hủy hoặc đã trả hàng, lúc đó vẫn từ chối được. */
export const acceptClaim = (id: string, body: AcceptQualityClaim) =>
  api<QualityClaimView>(`/api/quality-claims/${id}/accept`, { method: "POST", body });

/** BF-05.1 (chỉ Chủ HTX): đồng ý mức giảm thương lái đề nghị; sau đó ghi phiếu giảm giá vào hóa đơn. */
export const approvePriceCut = (id: string, body: ApproveQualityClaimPriceCut) =>
  api<QualityClaimView>(`/api/quality-claims/${id}/approve-price-cut`, { method: "POST", body });

/** BF-05.1 (chỉ Chủ HTX): không đồng ý mức giảm, đề nghị mức khác, gợi ý trả hàng, hoặc để thương lái chọn lại (`offer` null). */
export const counterOffer = (id: string, body: AcceptQualityClaim) =>
  api<QualityClaimView>(`/api/quality-claims/${id}/counter-offer`, { method: "POST", body });

/** CLAIM-02.1 (chỉ Chủ HTX): lý do bắt buộc. */
export const rejectClaim = (id: string, body: RejectQualityClaim) =>
  api<QualityClaimView>(`/api/quality-claims/${id}/reject`, { method: "POST", body });
