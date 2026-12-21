import { isApiError } from "@/services/errors";
import { num } from "@/utils/format";

/** Lượng giống dự kiến của chu kỳ và tổng sau phiên đang lưu, như máy chủ tính. */
export type SeedingOverPlan = { planned: number | null; total: number | null };

/**
 * Máy chủ hỏi lại khi phiên thả giống làm chu kỳ vượt trên 110% lượng giống dự kiến (409, `confirmFlag: confirmOverPlan`): gửi lại phiên kèm lý do thì lưu được.
 * null với lỗi khác. Vượt trên 150% là lỗi 400, không hỏi.
 */
export function seedingOverPlanOf(error: unknown): SeedingOverPlan | null {
  if (!isApiError(error) || error.status !== 409 || error.details.confirmFlag !== "confirmOverPlan") return null;
  const { plannedSeedQuantity: planned, totalQuantity: total } = error.details;
  return { planned: typeof planned === "number" ? planned : null, total: typeof total === "number" ? total : null };
}

/** Câu hỏi trên ô nhập lý do. */
export const overPlanText = ({ planned, total }: SeedingOverPlan) =>
  `${planned !== null && total !== null
    ? `Tính cả phiên này, chu kỳ đã thả ${num(total)} giống, vượt lượng dự kiến ${num(planned)}.`
    : "Tính cả phiên này, chu kỳ vượt lượng giống dự kiến."} Ghi lý do nếu vẫn lưu; lý do được lưu cùng phiên.`;
