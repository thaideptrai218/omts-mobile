/**
 * Lý do giữ số của các lồng thương lái báo sai, theo lô và lần báo: HTX rời phiếu cân (đi cân lại, mở lô khác) rồi quay lại thì lý do đã ghi vẫn còn. Chỉ nằm trong bộ nhớ:
 * gửi lại xong hoặc đăng xuất thì xóa.
 */
const store = new Map<string, Record<number, string>>();
const NONE: Record<number, string> = {};

const keyOf = (lotId: string, round: number | null) => `${lotId}:${round ?? 0}`;

/** Lý do theo số lồng của một lần báo sai. */
export const keptNotesOf = (lotId: string, round: number | null): Record<number, string> => store.get(keyOf(lotId, round)) ?? NONE;

/** Ghi lý do của một lồng; chuỗi trống thì bỏ lý do. */
export function setKeptNote(lotId: string, round: number | null, cageNumber: number, note: string) {
  const { [cageNumber]: _, ...rest } = keptNotesOf(lotId, round);
  store.set(keyOf(lotId, round), note.trim() ? { ...rest, [cageNumber]: note.trim() } : rest);
}

/** Đã gửi lại số cân của lô: lý do của mọi lần báo không còn dùng. */
export function dropKeptNotes(lotId: string) {
  for (const key of [...store.keys()]) if (key.startsWith(`${lotId}:`)) store.delete(key);
}

/** Đăng xuất hoặc hết phiên. */
export const clearKeptNotes = () => store.clear();
