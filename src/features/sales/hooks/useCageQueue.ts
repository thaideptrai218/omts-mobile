import type { NewCageWrite, PendingCage, WeighingSheetView, WeighingSide } from "@/features/sales/models/LotWeighing";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  addCage, addMyCage, newOperationId, removeCage, removeMyCage, updateCage, updateMyCage,
} from "@/features/sales/services/lotWeighingService";
import { CageSaveQueue, peekQueue, queueFor } from "@/features/sales/utils/cageSaveQueue";
import { classifyCageError } from "@/features/sales/utils/cageWriteError";

/** Gửi một thao tác ghi lồng lên đúng phiếu của nó, phía HTX hoặc phía thương lái. */
function sendWrite(side: WeighingSide, write: PendingCage): Promise<WeighingSheetView> {
  const mine = side === "trader";
  if (write.kind === "add") {
    const body = { kg: write.kg, number: write.number, clientOperationId: write.operationId };
    return mine ? addMyCage(write.sheetId, body) : addCage(write.lotId, write.sheetId, body);
  }
  const cageId = write.cageId ?? "";
  if (write.kind === "update") {
    return mine ? updateMyCage(write.sheetId, cageId, { kg: write.kg }) : updateCage(write.lotId, write.sheetId, cageId, { kg: write.kg });
  }
  return mine ? removeMyCage(write.sheetId, cageId) : removeCage(write.lotId, write.sheetId, cageId);
}

const createQueue = (side: WeighingSide) => (dispose: () => void) =>
  new CageSaveQueue((write) => sendWrite(side, write), classifyCageError, newOperationId, dispose);

/** Màn hình của phiếu cân: cách cập nhật khi hàng đợi có kết quả. */
export type CageQueueScreen = {
  onSaved: (sheet: WeighingSheetView) => void;
  onStale: () => void;
};

/**
 * Hàng đợi ghi lồng của một phiếu cân (xem `CageSaveQueue`): thêm lồng, sửa kg, xóa lồng. `onSaved` nhận phiếu cân mới sau mỗi thao tác; `onStale` được gọi khi cần tải lại phiếu cân.
 * Hàng đợi nằm ngoài màn hình nên rời đi rồi mở lại, các dòng đang lưu hoặc bị lỗi vẫn còn. Phía thương lái không dùng `lotId`.
 */
export function useCageQueue(side: WeighingSide, lotId: string, sheetId: string, screen: CageQueueScreen) {
  const key = `${side}:${sheetId}`;
  const [pending, setPending] = useState<readonly PendingCage[]>(() => peekQueue(key)?.pending ?? []);
  // Luôn dùng `onSaved` và `onStale` của lần render mới nhất mà không gắn lại hàng đợi.
  const latest = useRef(screen);
  latest.current = screen;

  useEffect(() => {
    const queue = queueFor(key, createQueue(side));
    setPending(queue.pending);
    return queue.attach({
      onChange: setPending,
      onSaved: (sheet) => latest.current.onSaved(sheet),
      onStale: () => latest.current.onStale(),
    });
  }, [key, side]);

  const enqueue = useCallback(
    (write: Omit<NewCageWrite, "lotId" | "sheetId">) => queueFor(key, createQueue(side)).enqueue({ ...write, lotId, sheetId }),
    [key, side, lotId, sheetId],
  );
  const retry = useCallback((operationId: string) => queueFor(key, createQueue(side)).retry(operationId), [key, side]);
  const discard = useCallback((operationId: string) => queueFor(key, createQueue(side)).discard(operationId), [key, side]);

  const add = useCallback((number: number, kg: number) => enqueue({ kind: "add", cageId: null, number, kg }), [enqueue]);
  const update = useCallback((cageId: string, number: number, kg: number) => enqueue({ kind: "update", cageId, number, kg }), [enqueue]);
  const remove = useCallback((cageId: string, number: number, kg: number) => enqueue({ kind: "remove", cageId, number, kg }), [enqueue]);
  return { pending, add, update, remove, retry, discard };
}
