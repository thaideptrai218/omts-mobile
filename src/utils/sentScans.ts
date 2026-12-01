/** Nơi nhớ qua lần mở lại trang (sessionStorage); null khi không dùng được. */
export type SentScanStore = Pick<Storage, "getItem" | "setItem">;

const KEEP = 30;

/**
 * Các lần quét điểm danh đã gửi lên máy chủ, theo mã định danh của lần quét (không phải nội dung mã QR: quét lại cùng một mã là lần quét mới). Nhớ trong bộ nhớ và,
 * khi có, trong `store`, để quay lại màn kết quả cũ (nút Back, tải lại trang) không gửi lại mã đã hết hạn và bị ghi một lần từ chối sai.
 */
export function createSentScans(store: SentScanStore | null, storageKey = "omts.sentScans") {
  const memory = new Set<string>();
  const stored = (): string[] => {
    try {
      const value: unknown = JSON.parse(store?.getItem(storageKey) ?? "[]");
      return Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  };
  return {
    has: (id: string) => memory.has(id) || stored().includes(id),
    add: (id: string) => {
      memory.add(id);
      try {
        store?.setItem(storageKey, JSON.stringify([...stored().filter((x) => x !== id), id].slice(-KEEP)));
      } catch {
        // Không ghi được (hết chỗ, không có quyền): bộ nhớ vẫn giữ trong lần mở này.
      }
    },
  };
}
