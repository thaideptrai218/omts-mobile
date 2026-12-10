import { ApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";

/** Lỗi "thông tin không hợp lệ" (MSG-GEN-01, mã cũ MSG01) kèm tên trường và gợi ý của backend; null với lỗi khác. */
function invalidField(err: unknown): { field: string; hint: string } | null {
  if (!(err instanceof ApiError) || (err.code !== "MSG01" && err.code !== "MSG-GEN-01")) return null;
  return { field: String(err.details.field ?? ""), hint: String(err.details.hint ?? "") };
}

/**
 * Lỗi khi lưu vật tư. Loại hàu của con giống đã dùng (phiếu nhập hoàn tất, lô ươm, lần thả giống) thì không đổi được
 * (`FarmingInputItemService`); loại hàu đã ngừng dùng thì phải chọn loại khác.
 */
export function inputItemErrorText(err: unknown) {
  const invalid = invalidField(err);
  if (invalid?.field === "Product") {
    return invalid.hint
      ? "Con giống này đã có trong phiếu nhập hoàn tất, lô ươm hoặc lần thả giống nên không đổi được loại hàu bán ra."
      : "Loại hàu bán ra đã ngừng dùng hoặc không còn. Hãy chọn loại hàu khác.";
  }
  if (invalid?.field === "Maturity days") return "Thời gian trưởng thành phải là số ngày từ 1 đến 3650.";
  return errorText(err);
}

/**
 * Lỗi khi lưu phiếu nhập. Một phiếu chỉ nhập con giống hoặc chỉ nhập vật tư và hàng khác (`ReceiptKindRules`); bè, thuế
 * suất và vùng của phiếu nháp đặt trên bản web có thể đã ngừng dùng từ lúc lưu nháp.
 */
export function receiptErrorText(err: unknown) {
  const invalid = invalidField(err);
  if (!invalid) return errorText(err);
  if (invalid.field === "Lines" && invalid.hint) {
    return "Một phiếu chỉ nhập con giống, hoặc chỉ nhập vật tư và hàng khác. Hãy tách thành hai phiếu.";
  }
  if (invalid.field === "Zone") return "Vùng nuôi của phiếu đã ngừng dùng. Bỏ hoặc đổi vùng trên bản web rồi lưu lại.";
  const line = /^Line (\d+) (raft|VAT rate)$/.exec(invalid.field);
  if (line?.[2] === "raft") return `Dòng ${line[1]}: bè đã ngừng dùng hoặc bạn không được chọn bè này. Bỏ hoặc đổi bè trên bản web rồi lưu lại.`;
  if (line?.[2] === "VAT rate") return `Dòng ${line[1]}: thuế suất GTGT đã ngừng dùng. Đổi thuế suất trên bản web rồi lưu lại.`;
  return errorText(err);
}
