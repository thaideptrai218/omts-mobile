import type { DisposalDraft, DisposalPage, DisposalQuery, OysterDisposal } from "@/features/farming/models/OysterDisposal";
import { disposalBody } from "@/features/farming/utils/oysterDisposal";
import { api } from "@/services/httpClient";
import { queryString } from "@/utils/queryString";

const BASE = "/api/product-disposals";

/** Các phiếu xuất hủy hàu của những vùng được xem, mới nhất trước. */
export const listDisposals = ({ filter, zoneId, search, from, to }: DisposalQuery, page: number) =>
  api<DisposalPage>(`${BASE}${queryString({ status: filter, zoneId, search, from, to, page, pageSize: 20 })}`);

export const getDisposal = (id: string) => api<OysterDisposal>(`${BASE}/${id}`);

export const createDisposal = (draft: DisposalDraft, complete: boolean) => api<OysterDisposal>(BASE, { method: "POST", body: disposalBody(draft, complete, null) });

/** Sửa phiếu tạm (kèm hoàn thành nếu `complete`) hoặc phiếu đã hoàn thành: số kg trừ kho được ghi lại theo phiếu mới. */
export const updateDisposal = (disposal: OysterDisposal, draft: DisposalDraft, complete: boolean) =>
  api<OysterDisposal>(`${BASE}/${disposal.id}`, { method: "PUT", body: disposalBody(draft, complete, disposal.rowVersion) });

export const completeDisposal = (disposal: OysterDisposal) => api<OysterDisposal>(`${BASE}/${disposal.id}/complete`, { method: "POST", body: { rowVersion: disposal.rowVersion } });

/** Hủy phiếu đã hoàn thành: số kg trở lại lô. */
export const cancelDisposal = (disposal: OysterDisposal, reason: string) =>
  api<OysterDisposal>(`${BASE}/${disposal.id}/cancel`, { method: "POST", body: { reason: reason.trim(), rowVersion: disposal.rowVersion } });

export const removeDisposal = (disposal: OysterDisposal) => api<unknown>(`${BASE}/${disposal.id}`, { method: "DELETE" }).then(() => true);
