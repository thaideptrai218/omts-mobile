import type {
  AddLotCage, AgreeLotWeighing, ChangeSheetOrder, CompleteLotWeighing, CreateWeighingSheet, DisputeLotWeighing, LotWeighed, LotWeighingSummary, MoveLotCage, SheetScreen,
  TraderWeighingPage, UpdateLotCage, WeighingLotFilter, WeighingLotPage, WeighingSheetView,
} from "@/features/sales/models/LotWeighing";

import { sortTraderRows } from "@/features/sales/utils/weighingDisputes";
import { api } from "@/services/httpClient";

const sheetApi = (path: string, options?: Parameters<typeof api>[1]) => api<WeighingSheetView>(path, options);

/** Đường dẫn của một phiếu cân ở phía HTX. */
const sheetPath = (lotId: string, sheetId: string) => `/api/harvest-lots/${lotId}/sheets/${sheetId}`;

const LOT_FILTER_QUERY: Record<WeighingLotFilter, string> = { waiting: "weighed=false", disputed: "disputed=true", weighed: "weighed=true" };

/** Lô chờ cân, lô thương lái báo sai còn chờ HTX trả lời, hoặc lô đã cân; mới thu trước; backend tự lọc theo vùng của người dùng. */
export const listWeighingLots = (filter: WeighingLotFilter, page: number) =>
  api<WeighingLotPage>(`/api/harvest-lots?${LOT_FILTER_QUERY[filter]}&sort=harvestedAt&sortDir=desc&page=${page}&pageSize=20`);

/** Các phiếu cân của một lô và số đếm của cả lô. */
export const lotSheets = (lotId: string) => api<LotWeighingSummary>(`/api/harvest-lots/${lotId}/sheets`);

/** Tạo phiếu cân: có đơn thì chỉ Chủ HTX; không có đơn thì người được cân lô, server trả phiếu chưa gắn đơn đang có nếu đã có. */
export const createSheet = (lotId: string, body: CreateWeighingSheet) => sheetApi(`/api/harvest-lots/${lotId}/sheets`, { method: "POST", body });

/** Gắn, đổi hoặc gỡ đơn của phiếu (chỉ Chủ HTX). */
export const changeSheetOrder = (lotId: string, sheetId: string, body: ChangeSheetOrder) => sheetApi(`${sheetPath(lotId, sheetId)}/order`, { method: "PUT", body });

/** Xóa phiếu chưa cân gì (chỉ Chủ HTX); lô phải còn ít nhất một phiếu. */
export const deleteSheet = (lotId: string, sheetId: string) => api<LotWeighingSummary>(sheetPath(lotId, sheetId), { method: "DELETE" });

export const weighingSheet = (lotId: string, sheetId: string) => sheetApi(`${sheetPath(lotId, sheetId)}/cages`);

/** Phiếu đang mở cùng các phiếu khác của lô, đọc một lượt. */
export const sheetScreen = (lotId: string, sheetId: string): Promise<SheetScreen> =>
  Promise.all([weighingSheet(lotId, sheetId), lotSheets(lotId)]).then(([sheet, lot]) => ({ sheet, lot }));

export const addCage = (lotId: string, sheetId: string, body: AddLotCage) => sheetApi(`${sheetPath(lotId, sheetId)}/cages`, { method: "POST", body });

export const updateCage = (lotId: string, sheetId: string, cageId: string, body: UpdateLotCage) =>
  sheetApi(`${sheetPath(lotId, sheetId)}/cages/${cageId}`, { method: "PUT", body });

export const removeCage = (lotId: string, sheetId: string, cageId: string) => sheetApi(`${sheetPath(lotId, sheetId)}/cages/${cageId}`, { method: "DELETE" });

/** Chuyển một lồng sang phiếu khác của lô; server trả lại phiếu nguồn. */
export const moveCage = (lotId: string, sheetId: string, cageId: string, body: MoveLotCage) =>
  sheetApi(`${sheetPath(lotId, sheetId)}/cages/${cageId}`, { method: "PUT", body });

/**
 * "Hoàn tất": phiếu lấy tổng kg các lồng; server quyết định kg cân. Phiếu có thương lái thì đây là gửi số cân cho thương lái; sau khi thương lái báo lồng
 * sai, gửi kèm `answers` (lý do giữ số) để gửi lại.
 */
export const completeWeighing = (lotId: string, sheetId: string, body: CompleteLotWeighing) => api<LotWeighed>(`${sheetPath(lotId, sheetId)}/weigh`, { method: "POST", body });

/** Phiếu cân của thương lái đang đăng nhập: chỉ phiếu của đơn của mình, mới thu trước; phiếu HTX đang chờ mình lên đầu trang. */
export const myWeighings = (page: number) =>
  api<TraderWeighingPage>(`/api/me/weighings?page=${page}&pageSize=20`).then((result) => ({ ...result, items: sortTraderRows(result.items) }));

export const myWeighingSheet = (sheetId: string) => sheetApi(`/api/me/weighings/${sheetId}`);

/** Thương lái tự cân một lồng bên cạnh HTX; số của HTX vẫn là số chính thức. */
export const addMyCage = (sheetId: string, body: AddLotCage) => sheetApi(`/api/me/weighings/${sheetId}/cages`, { method: "POST", body });

export const updateMyCage = (sheetId: string, cageId: string, body: UpdateLotCage) =>
  sheetApi(`/api/me/weighings/${sheetId}/cages/${cageId}`, { method: "PUT", body });

export const removeMyCage = (sheetId: string, cageId: string) => sheetApi(`/api/me/weighings/${sheetId}/cages/${cageId}`, { method: "DELETE" });

/** "Đồng ý số cân": thương lái đồng ý theo số HTX đã hoàn tất; chưa đồng ý thì HTX không lập được hóa đơn cho phiếu. */
export const agreeWeighing = (sheetId: string, body: AgreeLotWeighing) => sheetApi(`/api/me/weighings/${sheetId}/agree`, { method: "POST", body });

/** "Báo lồng cân sai" (chốt 02/12/2026): các lồng sai kèm số kg thương lái cân được và ghi chú; HTX cân lại hoặc giữ số rồi gửi lại. */
export const disputeWeighing = (sheetId: string, body: DisputeLotWeighing) => sheetApi(`/api/me/weighings/${sheetId}/dispute`, { method: "POST", body });

/** Mã một lần gửi lồng, giữ nguyên khi gửi lại sau lỗi mạng để server không cân trùng. Webview cũ có thể chưa có `crypto.randomUUID`. */
export function newOperationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${hex(3)}-${hex(12)}`;
}
