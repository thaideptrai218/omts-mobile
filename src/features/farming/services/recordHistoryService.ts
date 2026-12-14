import type { HistoryKind, RecordHistory } from "@/features/farming/models/RecordHistory";
import { api } from "@/services/httpClient";

/** Ai đã tạo, sửa, xóa bản ghi, lúc nào và đổi gì; bản ghi chưa có việc nào thì máy chủ trả 404. */
export const recordHistory = (kind: HistoryKind, id: string) => api<RecordHistory>(`/api/${kind}/${id}/history`);
