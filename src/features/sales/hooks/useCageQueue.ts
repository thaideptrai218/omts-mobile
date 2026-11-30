import type { LotWeighingSheet, NewCageWrite, PendingCage, WeighingSide } from "@/features/sales/models/LotWeighing";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSnackbar } from "zmp-ui";

import {
  addCage, addMyCage, newOperationId, removeCage, removeMyCage, updateCage, updateMyCage,
} from "@/features/sales/services/lotWeighingService";
import { CageSaveQueue, peekQueue, queueFor } from "@/features/sales/utils/cageSaveQueue";
import { classifyCageError } from "@/features/sales/utils/cageWriteError";

/** Gửi một thao tác ghi lồng lên đúng lô của nó, phía HTX hoặc phía thương lái. */
function sendWrite(side: WeighingSide, write: PendingCage): Promise<LotWeighingSheet> {
  const mine = side === "trader";
  if (write.kind === "add") {
    const body = { kg: write.kg, clientOperationId: write.operationId, ...(write.fixedNumber ? { number: write.number } : {}) };
    return mine ? addMyCage(write.lotId, body) : addCage(write.lotId, body);
  }
  const cageId = write.cageId ?? "";
  if (write.kind === "update") return mine ? updateMyCage(write.lotId, cageId, { kg: write.kg }) : updateCage(write.lotId, cageId, { kg: write.kg });
  return mine ? removeMyCage(write.lotId, cageId) : removeCage(write.lotId, cageId);
}

/** Số các lồng của bên này trên phiếu cân. */
const numbersOf = (side: WeighingSide) => (sheet: LotWeighingSheet) => (side === "trader" ? sheet.traderCages : sheet.cages).map((c) => c.number);

const createQueue = (side: WeighingSide) => (dispose: () => void) =>
  new CageSaveQueue((write) => sendWrite(side, write), classifyCageError, newOperationId, dispose, numbersOf(side));

/** Màn hình của phiếu cân: phiếu đang hiện, và cách cập nhật khi hàng đợi có kết quả. */
export type CageQueueScreen = {
  sheet: LotWeighingSheet | null;
  onSaved: (sheet: LotWeighingSheet) => void;
  onStale: () => void;
};

/**
 * Hàng đợi ghi lồng của phiếu cân một lô (xem `CageSaveQueue`): thêm lồng, sửa kg, xóa lồng. `onSaved` nhận phiếu cân mới sau mỗi thao tác; `onStale` được gọi khi cần tải lại phiếu cân.
 * Hàng đợi nằm ngoài màn hình nên rời đi rồi mở lại, các dòng đang lưu hoặc bị lỗi vẫn còn. Lồng gửi lại không kèm số mà rơi vào lồng khác thì báo bằng snackbar.
 */
export function useCageQueue(side: WeighingSide, lotId: string, screen: CageQueueScreen) {
  const { openSnackbar } = useSnackbar();
  const key = `${side}:${lotId}`;
  const [pending, setPending] = useState<readonly PendingCage[]>(() => peekQueue(key)?.pending ?? []);
  // Luôn dùng `onSaved` và `onStale` của lần render mới nhất mà không gắn lại hàng đợi.
  const latest = useRef({ onSaved: screen.onSaved, onStale: screen.onStale, openSnackbar });
  latest.current = { onSaved: screen.onSaved, onStale: screen.onStale, openSnackbar };

  useEffect(() => {
    const queue = queueFor(key, createQueue(side));
    setPending(queue.pending);
    return queue.attach({
      onChange: setPending,
      onSaved: (sheet) => latest.current.onSaved(sheet),
      onStale: () => latest.current.onStale(),
      onMoved: (from, to) => latest.current.openSnackbar({ text: `Lồng ${from} đã có người cân, đã lưu vào lồng ${to}`, type: "warning", duration: 8000 }),
    });
  }, [key, side]);

  // Phiếu cân đang hiện là mốc để hàng đợi nhận ra lồng nào vừa được lưu.
  const shown = screen.sheet;
  useEffect(() => {
    if (shown) peekQueue(key)?.observe(shown);
  }, [shown, key]);

  const enqueue = useCallback((write: Omit<NewCageWrite, "lotId">) => queueFor(key, createQueue(side)).enqueue({ ...write, lotId }), [key, side, lotId]);
  const retry = useCallback((operationId: string) => queueFor(key, createQueue(side)).retry(operationId), [key, side]);
  const discard = useCallback((operationId: string) => queueFor(key, createQueue(side)).discard(operationId), [key, side]);

  const add = useCallback((number: number, kg: number) => enqueue({ kind: "add", cageId: null, number, kg }), [enqueue]);
  const update = useCallback((cageId: string, number: number, kg: number) => enqueue({ kind: "update", cageId, number, kg }), [enqueue]);
  const remove = useCallback((cageId: string, number: number, kg: number) => enqueue({ kind: "remove", cageId, number, kg }), [enqueue]);
  return { pending, add, update, remove, retry, discard };
}
