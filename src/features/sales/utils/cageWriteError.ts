import type { CageWriteFailure } from "@/features/sales/models/LotWeighing";

import { ApiError, isNetworkError, TimeoutError } from "@/services/errors";
import { errorText } from "@/utils/errorText";

/**
 * Phân loại lỗi khi ghi một lồng. `uncertain`: không nhận được câu trả lời của server (mất mạng, quá giờ, lỗi 5xx) nên lồng có thể đã lưu;
 * gửi lại cùng mã thao tác thì server nhận ra và không cân trùng. `notFound`: server trả 404, lồng không còn trên phiếu cân. `numberRejected`: server từ chối số lồng đã chọn (400, trường `Number`,
 * máy khác vừa cân lồng đó). `refused`: server từ chối vì phiếu hay lô đã khác với màn hình (409: lô đã cân đủ lồng, phiếu đã có hóa đơn…), cần đọc lại phiếu.
 */
export function classifyCageError(error: unknown): CageWriteFailure {
  const text = errorText(error);
  if (isNetworkError(error) || error instanceof TimeoutError) return { text, uncertain: true, numberRejected: false, notFound: false, refused: false };
  if (error instanceof ApiError) {
    return {
      text,
      uncertain: error.status >= 500,
      numberRejected: error.status === 400 && error.details.field === "Number",
      notFound: error.status === 404,
      refused: error.status === 409,
    };
  }
  return { text, uncertain: false, numberRejected: false, notFound: false, refused: false };
}
