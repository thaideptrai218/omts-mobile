/**
 * Lý do giữ số của các lồng thương lái báo sai, theo phiếu cân và lần báo: HTX rời phiếu cân (đi cân lại, mở phiếu khác) rồi quay lại thì lý do đã ghi vẫn còn. Chỉ nằm trong bộ nhớ:
 * gửi lại xong hoặc đăng xuất thì xóa.
 */
const store = new Map<string, Record<number, string>>();
const NONE: Record<number, string> = {};

const keyOf = (sheetId: string, round: number | null) => `${sheetId}:${round ?? 0}`;

/** Lý do theo số lồng của một lần báo sai. */
export const keptNotesOf = (sheetId: string, round: number | null): Record<number, string> => store.get(keyOf(sheetId, round)) ?? NONE;

/** Ghi lý do của một lồng; chuỗi trống thì bỏ lý do. */
export function setKeptNote(sheetId: string, round: number | null, cageNumber: number, note: string) {
  const notes = { ...keptNotesOf(sheetId, round) };
  if (note.trim()) notes[cageNumber] = note.trim();
  else delete notes[cageNumber];
  store.set(keyOf(sheetId, round), notes);
}

/** Đã gửi lại số cân của phiếu: lý do của mọi lần báo không còn dùng. */
export function dropKeptNotes(sheetId: string) {
  for (const key of [...store.keys()]) if (key.startsWith(`${sheetId}:`)) store.delete(key);
}

/** Đăng xuất hoặc hết phiên. */
export const clearKeptNotes = () => store.clear();
