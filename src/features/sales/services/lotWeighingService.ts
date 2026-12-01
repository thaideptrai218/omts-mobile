import type {
  AddLotCage, AgreeLotWeighing, CompleteLotWeighing, DisputeLotWeighing, LotWeighed, LotWeighingSheetResponse, TraderWeighingPage, UpdateLotCage, WeighingLotPage,
} from "@/features/sales/models/LotWeighing";

import { withCageSlots } from "@/features/sales/utils/cageSlots";
import { sortTraderRows } from "@/features/sales/utils/weighingDisputes";
import { api } from "@/services/httpClient";
import { parseNumber } from "@/utils/format";

/** Gọi API trả phiếu cân và điền `cageSlots` cho bản server cũ chưa có. */
const sheetApi = (path: string, options?: Parameters<typeof api>[1]) => api<LotWeighingSheetResponse>(path, options).then(withCageSlots);

/** Lô chờ cân (`weighed=false`) hoặc lô đã cân, mới thu trước; backend tự lọc theo vùng của người dùng. */
export const listWeighingLots = (weighed: boolean, page: number) =>
  api<WeighingLotPage>(`/api/harvest-lots?weighed=${weighed}&sort=harvestedAt&sortDir=desc&page=${page}&pageSize=20`);

export const weighingSheet = (lotId: string) => sheetApi(`/api/harvest-lots/${lotId}/cages`);

export const addCage = (lotId: string, body: AddLotCage) => sheetApi(`/api/harvest-lots/${lotId}/cages`, { method: "POST", body });

export const updateCage = (lotId: string, cageId: string, body: UpdateLotCage) =>
  sheetApi(`/api/harvest-lots/${lotId}/cages/${cageId}`, { method: "PUT", body });

export const removeCage = (lotId: string, cageId: string) => sheetApi(`/api/harvest-lots/${lotId}/cages/${cageId}`, { method: "DELETE" });

/**
 * "Hoàn tất": lô lấy tổng kg các lồng; server quyết định kg cân của lô. Lô có thương lái thì đây là gửi số cân cho thương lái; sau khi thương lái báo lồng
 * sai, gửi kèm `answers` (lý do giữ số) để gửi lại.
 */
export const completeWeighing = (lotId: string, body: CompleteLotWeighing) => api<LotWeighed>(`/api/harvest-lots/${lotId}/weigh`, { method: "POST", body });

/** Phiếu cân của thương lái đang đăng nhập (chốt 24/11/2026, OMTS-227): chỉ lô của đơn của mình, mới thu trước; lô HTX đang chờ mình lên đầu trang. */
export const myWeighingLots = (page: number) =>
  api<TraderWeighingPage>(`/api/me/weighings?page=${page}&pageSize=20`).then((result) => ({ ...result, items: sortTraderRows(result.items) }));

export const myWeighingSheet = (lotId: string) => sheetApi(`/api/me/weighings/${lotId}`);

/** Thương lái tự cân một lồng bên cạnh HTX; số của HTX vẫn là số chính thức. */
export const addMyCage = (lotId: string, body: AddLotCage) => sheetApi(`/api/me/weighings/${lotId}/cages`, { method: "POST", body });

export const updateMyCage = (lotId: string, cageId: string, body: UpdateLotCage) =>
  sheetApi(`/api/me/weighings/${lotId}/cages/${cageId}`, { method: "PUT", body });

export const removeMyCage = (lotId: string, cageId: string) => sheetApi(`/api/me/weighings/${lotId}/cages/${cageId}`, { method: "DELETE" });

/** "Đồng ý số cân": thương lái đồng ý theo số HTX đã hoàn tất; chưa đồng ý thì HTX không lập được hóa đơn cho lô. */
export const agreeWeighing = (lotId: string, body: AgreeLotWeighing) => sheetApi(`/api/me/weighings/${lotId}/agree`, { method: "POST", body });

/** "Báo lồng cân sai" (chốt 02/12/2026): các lồng sai kèm số kg thương lái cân được và ghi chú; HTX cân lại hoặc giữ số rồi gửi lại. */
export const disputeWeighing = (lotId: string, body: DisputeLotWeighing) => sheetApi(`/api/me/weighings/${lotId}/dispute`, { method: "POST", body });

/** Kg của một lồng gõ vào: số lớn hơn 0, tối đa 3 chữ số thập phân; null khi sai. */
export function cageKg(text: string): number | null {
  const kg = parseNumber(text);
  return kg !== null && kg > 0 && Math.round(kg * 1000) === kg * 1000 ? kg : null;
}

/** Mã một lần gửi lồng, giữ nguyên khi gửi lại sau lỗi mạng để server không cân trùng. Webview cũ có thể chưa có `crypto.randomUUID`. */
export function newOperationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${hex(3)}-${hex(12)}`;
}
