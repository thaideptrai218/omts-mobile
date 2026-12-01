import { createSentScans } from "@/utils/sentScans";

function sessionStore() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Các lần quét điểm danh đã gửi trong lần mở app này (xem `createSentScans`). */
export const sentScans = createSentScans(sessionStore());
