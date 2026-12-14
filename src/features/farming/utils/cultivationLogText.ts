import type { CultivationLogView, LogType } from "@/features/farming/models/CultivationLog";
import { date } from "@/utils/format";

/** Loại việc của một lần đi bè, theo danh mục của máy chủ. */
export const LOG_TYPES: [LogType, string][] = [
  ["FEEDING", "Cho ăn"], ["CLEANING", "Vệ sinh bè, lồng"], ["INSPECTION", "Kiểm tra"], ["DISEASE", "Phòng, trị bệnh"], ["REPAIR", "Sửa chữa"], ["OTHER", "Khác"],
];

export const logTypeText = (type: LogType) => LOG_TYPES.find(([key]) => key === type)?.[1] ?? "Khác";

const NOTE_LENGTH = 80;

/** "Vệ sinh bè, lồng · Nước trong · An ghi". Ghi chú dài thì cắt bớt. */
export function logMeta(log: Pick<CultivationLogView, "logType" | "notes" | "recordedByName">): string {
  const notes = log.notes?.trim().replace(/\s+/g, " ") ?? "";
  const short = notes.length > NOTE_LENGTH ? `${notes.slice(0, NOTE_LENGTH).trimEnd()}…` : notes;
  return [logTypeText(log.logType), short, log.recordedByName ? `${log.recordedByName} ghi` : null].filter(Boolean).join(" · ");
}

/** "Bè B01 · 05/12/2026". */
export const logTitle = (log: Pick<CultivationLogView, "raftCode" | "visitDate">) => `Bè ${log.raftCode} · ${date(log.visitDate)}`;
