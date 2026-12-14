import type { Paged } from "@/models/Pagination";

/** Nhật ký nuôi của bè và của chu kỳ (CYCLE-04), theo `CultivationLogDtos.cs` của backend. */

/** Ảnh của nhật ký, chỉ nhân viên xem (BR-FARM-09). `url` là link có hạn, đọc lại nhật ký để có link mới. */
export type CultivationLogPhoto = { key: string; sortOrder: number; url: string };

export type LogType = "FEEDING" | "CLEANING" | "INSPECTION" | "DISEASE" | "REPAIR" | "OTHER";

export type CultivationLogView = {
  id: string;
  /** Null khi ngày ghi bè không có chu kỳ nuôi. */
  cycleId: string | null;
  raftId: string;
  raftCode: string;
  zoneId: string;
  zoneName: string;
  visitDate: string;
  logType: LogType;
  notes: string | null;
  photos: CultivationLogPhoto[];
  recordedByAccountId: string;
  recordedByName: string | null;
  recordedAt: string;
  /** Sửa hoặc xóa được: chu kỳ đang mở, người ghi hoặc Chủ HTX. */
  canCorrect: boolean;
  rowVersion: string;
};

export type CultivationLogPage = Paged<CultivationLogView>;

/** Bộ lọc nhật ký của mọi bè; chuỗi rỗng là không lọc. */
export type CultivationLogQuery = { zoneId: string; logType: LogType | ""; search: string; from: string; to: string };

/** Bè đã chọn từ danh sách nhật ký hoặc danh sách bè. */
export type LogRaftRef = { raftId: string; zoneId: string; raftCode: string | null };

/** Sổ nhật ký đang mở: của một chu kỳ (`cycleStart` có ngày) hoặc của bè qua mọi chu kỳ. */
export type LogBook = { logs: CultivationLogView[]; raftCode: string; cycleStart: string; canRecord: boolean; canRead: boolean };

export type CultivationLogSaved = { log: CultivationLogView; message: string; messageCode: string };

/** Phiếu nhật ký: ảnh cũ giữ lại theo `key`, ảnh mới chụp là Blob. */
export type CultivationLogDraft = {
  visitDate: string;
  logType: LogType;
  notes: string;
  keepPhotos: CultivationLogPhoto[];
  newPhotos: Blob[];
};
