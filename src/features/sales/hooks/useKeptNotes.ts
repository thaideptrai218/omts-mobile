import { useState } from "react";

import { dropKeptNotes, keptNotesOf, setKeptNote } from "@/features/sales/utils/keptNotes";

/** Lý do giữ số của lần báo sai hiện tại (xem `keptNotes`): rời phiếu cân rồi quay lại vẫn còn, gửi lại xong thì xóa. */
export function useKeptNotes(lotId: string, round: number | null) {
  const [, rerender] = useState(0);
  return {
    notes: keptNotesOf(lotId, round),
    keep: (cageNumber: number, note: string) => {
      setKeptNote(lotId, round, cageNumber, note);
      rerender((n) => n + 1);
    },
    drop: () => {
      dropKeptNotes(lotId);
      rerender((n) => n + 1);
    },
  };
}
