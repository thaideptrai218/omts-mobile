import type { Paged } from "@/models/Pagination";

/** Phiếu xuất hủy hàu (XHS), theo `ProductDisposalDtos.cs` của backend: số kg của sản phẩm bị bỏ, lấy từ lô thu hoạch của một vùng. */

export type DisposalLine = {
  id: string;
  lineNumber: number;
  productId: string;
  productCode: string;
  productName: string;
  harvestLotId: string;
  lotCode: string;
  kg: number;
  note: string | null;
};

export type DisposalItem = {
  id: string;
  code: string;
  statusId: number;
  disposedAt: string;
  zoneId: string;
  zoneCode: string;
  reason: string | null;
  notes: string | null;
  totalKg: number;
  createdBy: string | null;
};

export type OysterDisposal = DisposalItem & {
  lines: DisposalLine[];
  createdAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  rowVersion: string;
};

/** `summary.totalKg` là tổng kg các phiếu hoàn thành khớp bộ lọc, không chỉ trang đang xem. */
export type DisposalPage = Paged<DisposalItem> & { summary: { totalKg: number } };

export type DisposalFilter = "All" | "Draft" | "Completed" | "Cancelled";

export type DisposalQuery = { filter: DisposalFilter; zoneId: string; search: string; from: string; to: string };

/** Một dòng đang nhập. `availableKg`: số kg lô còn của sản phẩm, gồm cả phần phiếu này đang giữ; null khi không đọc được lô. */
export type DisposalLineDraft = { productId: string; productName: string; lotId: string; lotCode: string; kg: string; note: string; availableKg: number | null };

/** `disposedAt` rỗng là lúc lưu; chỉ Chủ HTX chọn giờ được. */
export type DisposalDraft = { zoneId: string; disposedAt: string; reason: string; notes: string; lines: DisposalLineDraft[] };

export type SaveDisposal = {
  code: null;
  disposedAt: string | null;
  zoneId: string;
  reason: string | null;
  notes: string | null;
  lines: { productId: string; harvestLotId: string; kg: number | null; note: string | null }[];
  complete: boolean;
  rowVersion: string | null;
};
