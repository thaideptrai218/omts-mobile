import type { SeedingLaneView, SeedingRecordView } from "@/features/farming/models/Seeding";

import { isApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";
import { parseNumber } from "@/utils/format";

/**
 * Phần trăm của từng luống trong một phiên thả giống hay một chuyến thu (chốt 12/11/2026): mỗi luống lớn hơn 0, tối đa 100, tối đa 2 chữ số thập phân, và
 * cộng các phiên (các chuyến) trong chu kỳ không quá 100. Phần trăm là ước lượng bằng mắt, không liên quan số mảnh giống hay số lồng.
 */

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Phần còn lại của một luống, làm tròn 2 số, trong khoảng 0 đến 100. */
export const leftPercent = (value: number) => Math.min(100, Math.max(0, round2(value)));

/** Số phần trăm viết kiểu Việt (dấu phẩy thập phân) cho ô nhập và câu chữ. */
export const percentText = (n: number) => String(round2(n)).replace(".", ",");

/**
 * Luống của phiên đang sửa mà máy chủ không gửi phần trăm (phiên ghi trước khi có phần trăm): để trống thì máy chủ giữ phần cũ của luống, nên ô không bắt buộc và
 * không biết phần còn lại.
 */
export function unknownShares(record: SeedingRecordView | null): number[] {
  const known = new Set((record?.lanePercents ?? []).map((p) => p.laneNumber));
  return (record?.laneNumbers ?? []).filter((n) => !known.has(n));
}

/**
 * Phần còn thả thêm được của mỗi luống: của máy chủ (`remainingPercent`), cộng phần của chính phiên đang sửa vì phần đó được tính lại. Luống của phiên không rõ
 * phần cũ (`unknownShares`) không có giới hạn ở đây: máy chủ kiểm tra.
 */
export function seedingLimits(lanes: SeedingLaneView[], record: SeedingRecordView | null): Record<number, number> {
  const own = new Map((record?.lanePercents ?? []).map((p) => [p.laneNumber, p.percent]));
  const unknown = unknownShares(record);
  return Object.fromEntries(lanes.filter((l) => !unknown.includes(l.laneNumber)).map((l) => [l.laneNumber, leftPercent(l.remainingPercent + (own.get(l.laneNumber) ?? 0))]));
}

/** Phần còn thu thêm được của mỗi luống: 100 trừ phần các chuyến trước đã thu (chưa ai ghi phần trăm thì coi như 0). */
export const harvestLimits = (lanes: { laneNumber: number; harvestedPercent: number | null }[]): Record<number, number> =>
  Object.fromEntries(lanes.map((l) => [l.laneNumber, leftPercent(100 - (l.harvestedPercent ?? 0))]));

/**
 * Lỗi phần trăm của các luống `lanes`, bằng tiếng Việt; chuỗi rỗng là hợp lệ. Mỗi luống bắt buộc có số, lớn hơn 0, tối đa 100, tối đa 2 chữ số sau dấu phẩy
 * và không quá phần còn lại `limits[luống]`. `verb`: "thả" cho thả giống, "thu" cho thu hoạch.
 */
export function lanePercentsError(lanes: number[], texts: Record<number, string>, limits: Record<number, number>, verb: "thả" | "thu"): string {
  for (const lane of lanes) {
    const text = (texts[lane] ?? "").trim();
    if (!text) return verb === "thu" ? `Nhập % đã thu trong chuyến này của luống ${lane} (luống chưa thu hết).` : `Nhập % luống đạt của luống ${lane}.`;
    const value = parseNumber(text);
    if (value === null || value <= 0 || value > 100 || round2(value) !== value) {
      return `Phần trăm của luống ${lane} phải lớn hơn 0, tối đa 100 và tối đa 2 chữ số sau dấu phẩy.`;
    }
    const left = limits[lane];
    if (left !== undefined && value > left) return `Luống ${lane} chỉ còn ${percentText(left)}% có thể ${verb}.`;
  }
  return "";
}

/** Trường multipart `lanePercents`: một đối tượng JSON từ số luống sang phần trăm, ví dụ {"1":60,"2":100}, chỉ gồm các luống `lanes`. */
export const lanePercentsJson = (lanes: number[], texts: Record<number, string>) =>
  JSON.stringify(Object.fromEntries(lanes.map((lane) => [String(lane), parseNumber(texts[lane] ?? "")])));

/**
 * Câu báo lỗi phần trăm từng luống máy chủ trả (400, trường `LanePercent`: luống vượt phần còn lại `remainingPercent`, số không hợp lệ, hay luống không thuộc bản ghi),
 * để hiện ngay dưới các ô phần trăm; null khi lỗi không phải lỗi này. Chữ lấy từ `errorText`, chỗ duy nhất dịch lỗi máy chủ.
 */
export const lanePercentRefusal = (error: unknown): string | null =>
  isApiError(error) && error.details.field === "LanePercent" ? errorText(error) : null;
