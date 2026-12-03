import { describe, expect, it } from "vitest";

import { ApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";

/** Lỗi nghiệp vụ MSG-GEN-09: mã cũ MSG61, lý do ở `reasonCode`, câu tiếng Việt ở `detail`. */
const business = (reasonCode: string, detail: string, extra: Record<string, unknown> = {}) =>
  new ApiError(409, "MSG61", detail, { reasonCode, ...extra });

describe("errorText for work-day plan reasons", () => {
  it("shows the server sentence addressed to the worker for CANNOT_ACCEPT", () => {
    const detail = "Bạn đã chấm công việc khác hôm nay. Hãy báo người phụ trách kế hoạch KNL000007.";
    expect(errorText(business("CANNOT_ACCEPT", detail))).toBe(detail);
  });

  it("falls back to an app sentence when an older server sends English", () => {
    expect(errorText(business("CANNOT_ACCEPT", "Cannot accept"))).toContain("Hãy báo người phụ trách kế hoạch");
  });

  it("uses the server sentence for BUSY_ELSEWHERE when it names the other plan, otherwise the app sentence", () => {
    const detail = "Bạn đã có việc ở KNL000001 (06:00 – 11:00) trùng giờ với kế hoạch này.";
    expect(errorText(business("BUSY_ELSEWHERE", detail, { otherPlanCode: "KNL000001" }))).toBe(detail);
    expect(errorText(business("BUSY_ELSEWHERE", "Busy"))).toContain("trùng giờ");
  });

  it("explains NOT_PENDING for a worker who already accepted", () => {
    expect(errorText(business("NOT_PENDING", "x"))).toContain("Bạn đã nhận việc này");
  });

  it("explains a still checked in worker with the server sentence", () => {
    const detail = "Bạn chưa chấm công ra KNL000001. Quét mã ra trước hoặc báo người phụ trách.";
    expect(errorText(business("STILL_CHECKED_IN", detail, { workDayPlanCode: "KNL000001" }))).toBe(detail);
    expect(errorText(business("STILL_CHECKED_IN", "Still"))).toContain("chưa chấm công ra");
  });

  it("names the cages of a weighing report in Vietnamese", () => {
    const invalid = (field: string) => errorText(new ApiError(400, "MSG01", "Invalid", { field }));
    expect(invalid("Cage 3 kg")).toContain("Số kg của lồng 3");
    expect(invalid("Cage 3 note")).toContain("Ghi chú của lồng 3");
    expect(invalid("Cage 3 answer")).toContain("Lý do giữ số hoặc không cân của lồng 3");
    expect(invalid("Cage 3")).toContain("Lồng 3 (không có trên phiếu cân)");
    expect(invalid("Cages")).toContain("Danh sách lồng");
  });

  it("says the purchase request must be accepted before its lot is weighed", () => {
    const detail = "Yêu cầu mua YCM000012 chưa được nhận đơn. Chủ HTX nhận đơn trước rồi mới cân lô L-B01-0212.";
    expect(errorText(business("REQUEST_NOT_ACCEPTED", detail, { requestCode: "YCM000012" }))).toBe(detail);
    expect(errorText(business("REQUEST_NOT_ACCEPTED", "Not accepted", { requestCode: "YCM000012" }))).toBe(
      "Yêu cầu mua YCM000012 chưa được nhận đơn. Chủ HTX nhận đơn trước rồi mới cân.");
  });

  it("shows the server sentence for every refusal of a weighing sheet, which names the sheet", () => {
    for (const reason of ["SEVERAL_WEIGHING_SHEETS", "SHEET_INVOICED", "LOT_CAGES_FULL", "CAGE_MOVE_REFUSED", "SHEET_HAS_WEIGHING", "LAST_SHEET", "LOT_HAS_SEVERAL_LINES",
      "PLAN_ORDER_INVOICED", "WEIGHING_NOT_AGREED", "LOT_FOR_ANOTHER_ORDER", "TRADER_NOT_FINISHED", "CAGES_NOT_MATCHING", "WEIGHING_NOT_COMPLETED", "WEIGHING_LOCKED",
      "WEIGHING_NOT_CLOSED", "NO_TRADER"]) {
      const detail = `Phiếu cân L-B01-0312-P2: câu của máy chủ cho ${reason}.`;
      expect(errorText(business(reason, detail))).toBe(detail);
      // Máy chủ gửi tiếng Anh thì app có câu riêng, không rơi vào câu chung.
      expect(errorText(business(reason, "Refused"))).not.toContain("Không đổi được trạng thái");
    }
    expect(errorText(business("WEIGHING_NOT_AGREED", "Harvest lot is not agreed", { sheetCode: "L-B01-0312-P2" }))).toContain("phiếu L-B01-0312-P2");
    expect(errorText(business("WEIGHING_NOT_AGREED", "Not agreed"))).toBe("Thương lái chưa đồng ý số cân.");
    expect(errorText(business("CAGES_NOT_MATCHING", "Not matching", { cageNumbers: [3, 7] }))).toBe("Còn lồng chưa khớp giữa hai bên: 3, 7.");
    expect(errorText(business("CAGES_NOT_MATCHING", "Not matching"))).toBe("Còn lồng chưa khớp giữa hai bên.");
    expect(errorText(business("LOT_CAGES_FULL", "Full"))).toBe("Lô đã cân đủ số lồng đã thu.");
  });

  it("says only the Owner may do it for OWNER_ONLY, which arrives as a missing permission", () => {
    expect(errorText(new ApiError(403, "MSG02", "You do not have permission", { reasonCode: "OWNER_ONLY" }))).toBe("Chỉ Chủ HTX làm được việc này.");
    expect(errorText(new ApiError(403, "MSG02", "You do not have permission"))).toBe("Bạn không có quyền thực hiện thao tác này.");
  });

  it("names the orders and the raft line of a harvest plan", () => {
    const invalid = (field: string) => errorText(new ApiError(400, "MSG01", "Invalid", { field }));
    expect(invalid("Sales orders")).toContain("Đơn hàng của kế hoạch");
    expect(invalid("Line 2 cages")).toContain("Bè thứ 2 của kế hoạch: số lồng dự kiến");
    expect(invalid("Line 3 required people")).toContain("Bè thứ 3 của kế hoạch: số người cần");
    expect(invalid("Line 1 quantity")).toContain("Dòng 1: số lượng");
  });

  it("names the order and the target sheet of a weighing sheet", () => {
    const invalid = (field: string) => errorText(new ApiError(400, "MSG01", "Invalid", { field }));
    expect(invalid("Sales order")).toContain("Đơn hàng");
    expect(invalid("Target sheet")).toContain("Phiếu nhận lồng");
  });

  it("says when the check-in of the shift opens, with the server sentence", () => {
    const detail = "Ca Sáng chỉ cho chấm công vào từ 06:30 đến 07:30. Hiện chưa trong khoảng giờ này nên chưa thể chấm công vào.";
    expect(errorText(business("OUTSIDE_CHECK_IN_WINDOW", detail, { from: "06:30:00", to: "07:30:00" }))).toBe(detail);
    expect(errorText(business("OUTSIDE_CHECK_IN_WINDOW", "Outside"))).toContain("giờ vào ca");
  });

  it("explains a code scanned for the wrong plan", () => {
    expect(errorText(business("WRONG_PLAN", "Wrong"))).toContain("kế hoạch khác");
  });

  it("asks the manager to lock the plan first or reopen it", () => {
    expect(errorText(business("PLAN_NOT_LOCKED", "x"))).toContain("Hãy chốt lịch trước");
    expect(errorText(business("PLAN_LOCKED", "x"))).toContain("mở lại lịch");
  });

  it("names the Accept field of an invalid answer", () => {
    expect(errorText(new ApiError(400, "MSG01", "x", { field: "Accept" }))).toContain("Câu trả lời");
  });
});
