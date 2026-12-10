import { describe, expect, it } from "vitest";

import { ApiError } from "@/services/errors";
import { errorText, lockStepWording } from "@/utils/errorText";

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

  it("asks the manager to lock the people first or unlock them, with the app's names of the steps", () => {
    expect(errorText(business("PLAN_NOT_LOCKED", "x"))).toContain("Hãy chốt người trước");
    expect(errorText(business("PLAN_NOT_LOCKED", "x"))).toContain("bắt đầu ngày làm (mở mã vào ca)");
    expect(errorText(business("PLAN_LOCKED", "x"))).toContain("bỏ chốt người");
    expect(errorText(business("CONFIRM_SHORT", "x"))).toContain("chốt người");
  });

  it("renames the lock step in a server sentence it shows as it is", () => {
    const detail = "Chưa chốt được kế hoạch: yêu cầu mua YC000001 chưa được nhận đơn. Khi mọi bè đã đủ người (hoặc đã chốt lịch), hãy mở yêu cầu ở màn Đặt hàng.";
    expect(errorText(business("REQUEST_NOT_ACCEPTED", detail))).toContain("(hoặc đã chốt người)");
    expect(lockStepWording("Kế hoạch KNL1 đã chốt lịch. Hãy mở lại lịch để thêm người. Chốt lịch xong. Lịch đã chốt."))
      .toBe("Kế hoạch KNL1 đã chốt người. Hãy bỏ chốt người để thêm người. Chốt người xong. Đã chốt người.");
  });

  it("names the buttons that open an attendance session", () => {
    expect(errorText(business("NO_OPEN_SESSION", "x"))).toContain("Bắt đầu ngày làm");
  });

  it("names the Accept field of an invalid answer", () => {
    expect(errorText(new ApiError(400, "MSG01", "x", { field: "Accept" }))).toContain("Câu trả lời");
  });
});

describe("errorText for the newer backend codes", () => {
  const api = (status: number, code: string, detail: string, extra: Record<string, unknown> = {}) => new ApiError(status, code, detail, extra);

  it("shows the server's Vietnamese sentence, or builds it from the parameters", () => {
    const detail = "Lô L-B01-0212 chỉ còn 120 kg, không thể lấy 150 kg. Hãy giảm số kg hoặc chọn thêm lô khác.";
    expect(errorText(api(409, "MSG-SALE-25", detail))).toBe(detail);
    expect(errorText(api(409, "MSG-SALE-25", "Lot has not enough kg", { parameters: { lot_code: "L-B01-0212", available_kg: 120.5, requested_kg: 150 } })))
      .toBe("Lô L-B01-0212 chỉ còn 120,5 kg, không thể lấy 150 kg. Hãy giảm số kg hoặc chọn thêm lô khác.");
  });

  it("translates the English sales invoice messages with their parameters", () => {
    expect(errorText(api(409, "MSG-SALE-20", "Invoice HD001 has a sales return", { parameters: { invoice_code: "HD001" } })))
      .toBe("Hóa đơn HD001 đã có phiếu trả hàng nên không sửa hay hủy được.");
    expect(errorText(api(409, "MSG-SALE-17", "After this cancellation…", {
      confirmationField: "confirmOwedBack", customerName: "Anh Ba", owedBackAmount: 250000, parameters: { action: "cancellation" },
    }))).toBe("Sau khi hủy hóa đơn, HTX sẽ nợ lại Anh Ba 250.000 đ. Kế toán sẽ trả lại số tiền này hoặc trừ vào các hóa đơn sau. Cần xác nhận lại trước khi lưu.");
  });

  it("names the order status in Vietnamese instead of the English name inside the server sentence", () => {
    const detail = "Đơn đặt hàng DH000012 đang ở trạng thái Completed nên không lập thêm hóa đơn được.";
    expect(errorText(api(409, "MSG-ORDER-05", detail, { parameters: { order_code: "DH000012", status: "Completed" } })))
      .toBe("Đơn đặt hàng DH000012 đang ở trạng thái Hoàn thành nên không lập thêm hóa đơn được.");
  });

  it("names the employees still checked in before a record is completed", () => {
    const error = api(409, "MSG-LABOR-37", "Lan, Minh not checked out yet.", {
      reasonCode: "ATTENDANCE_OPEN", employees: [{ id: "1", code: "NV1", name: "Lan", checkedIn: true }, { id: "2", code: "NV2", name: "Minh", checkedIn: false }],
    });
    expect(errorText(error)).toBe("Lan, Minh chưa chấm công ra. Hãy chấm công ra cho họ trước khi hoàn tất, hoặc Chủ HTX hoàn tất kèm lý do.");
  });

  it("explains a lot that cannot be published from its missing items", () => {
    const error = api(409, "MSG-TRACE-01", "Harvest lot L1 cannot be published yet", {
      lotCode: "L1", missing: [{ kind: "NoSeedingSession", laneNumber: 2, seedLotCodes: [], zoneCode: null }],
    });
    expect(errorText(error)).toBe("Lô thu hoạch L1 chưa công bố được nguồn gốc. Luống 2 chưa có phiên thả giống trong chu kỳ này.");
  });

  it("names the item, the unit and the used quantities of a corrected receipt line", () => {
    const error = api(400, "MSG-PURCHASE-10", "Giống hàu: the quantity cannot be less than 120 con (100 seeded, 20 returned).", {
      field: "Line 1", minQuantity: 120, seededQuantity: 100, returnedQuantity: 20,
    });
    expect(errorText(error)).toBe("Giống hàu: số lượng không được nhỏ hơn 120 con (đã thả giống 100 con, đã trả nhà cung cấp 20 con).");
  });

  it("shows the server sentence of a seeding plan refusal, which names the raft and the batch", () => {
    const detail = "Bè B01 đang nuôi Hàu Thái, còn đợt ươm U001 là Hàu ta. Bè chỉ nhận giống cùng loại hàu.";
    expect(errorText(business("BATCH_OTHER_KIND", detail))).toBe(detail);
    expect(errorText(business("NO_FREE_LANE", "No lane"))).toContain("không còn luống nào");
    const mismatch = "Kế hoạch KNL000003 là kế hoạch Thả giống, không phải kế hoạch Thu hoạch.";
    expect(errorText(business("PLAN_MISMATCH", mismatch))).toBe(mismatch);
  });

  it("lists the purchase requests that keep a harvest plan from being confirmed", () => {
    expect(errorText(business("REQUEST_NOT_ACCEPTED", "Not accepted", { requestCodes: ["YCM000001", "YCM000002"] })))
      .toContain("yêu cầu mua YCM000001, YCM000002 chưa được nhận đơn");
  });

  it("says whether the lane percent left is for seeding or for harvesting", () => {
    const lane = (hint: string) => errorText(api(400, "MSG01", "Lane percent is missing or invalid.", { field: "LanePercent", hint, laneNumber: 2, remainingPercent: 40.5 }));
    expect(lane("Làn 2 còn 40.5% có thể thả thêm.")).toBe("Luống 2 chỉ còn 40,5% có thể thả thêm. Sửa phần trăm của luống này rồi lưu lại.");
    expect(lane("Làn 2 còn 40.5% có thể thu thêm.")).toBe("Luống 2 chỉ còn 40,5% có thể thu thêm. Sửa phần trăm của luống này rồi lưu lại.");
  });

  it("names the raft and the supplier lot code of a line in words that fit a receipt and a harvest plan", () => {
    const invalid = (field: string) => errorText(new ApiError(400, "MSG01", "Invalid", { field }));
    expect(invalid("Line 2 raft")).toContain("Dòng 2: bè (phải là bè đang dùng");
    expect(invalid("Line 1 VAT rate")).toContain("Dòng 1: thuế suất GTGT");
    expect(invalid("Line 3 supplier lot code")).toContain("Dòng 3: mã lô của nhà cung cấp");
  });

  it("names the water indicators whose minimum is not below the maximum, under the new and the old code", () => {
    const fields = { field: "pH minimum", fields: ["pH minimum", "Temperature minimum"] };
    const text = "Giá trị thấp nhất của pH và nhiệt độ phải nhỏ hơn giá trị cao nhất. Ngưỡng chưa được lưu; vui lòng sửa lại.";
    expect(errorText(api(400, "MSG-WATER-05", "The minimum of pH and temperature…", fields))).toBe(text);
    expect(errorText(api(400, "MSG28", "The minimum of pH and temperature…", fields))).toBe(text);
  });

  it("shows the server sentence when no job type holds the kind of a new plan", () => {
    const detail = "Chưa có loại công việc \"Thả giống\" đang sử dụng. Hãy thêm hoặc dùng lại loại công việc này trong Lao động rồi chọn nhân công.";
    expect(errorText(business("JOB_TYPE_MISSING", detail, { parameters: { job_name: "Thả giống" } }))).toBe(detail);
    expect(errorText(business("JOB_TYPE_MISSING", "No job type", { parameters: { job_name: "Thả giống" } }))).not.toContain("xác nhận người");
  });

  it("asks a signed-out device to link the account again", () => {
    expect(errorText(api(403, "ZALO_DEVICE_REVOKED", "This device was signed out"))).toBe("Thiết bị này đã bị đăng xuất. Bấm Liên kết tài khoản để vào lại.");
  });
});
