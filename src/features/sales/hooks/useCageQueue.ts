import type { LotWeighingSheet, PendingCage } from "@/features/sales/models/LotWeighing";
import { useCallback, useEffect, useRef, useState } from "react";

import { newOperationId } from "@/features/sales/services/lotWeighingService";
import { CageSaveQueue } from "@/features/sales/utils/cageSaveQueue";
import { errorText } from "@/utils/errorText";

/**
 * Hàng đợi lưu lồng của một phiếu cân (xem `CageSaveQueue`). `send` gửi một lồng lên server và trả phiếu cân mới; `onSaved` nhận phiếu đó.
 * Rời màn hình khi còn lồng trong hàng thì các lồng vẫn được gửi nốt, chỉ không cập nhật giao diện.
 */
export function useCageQueue(send: (cage: PendingCage) => Promise<LotWeighingSheet>, onSaved: (sheet: LotWeighingSheet) => void) {
  const [pending, setPending] = useState<readonly PendingCage[]>([]);
  // Luôn dùng `send` và `onSaved` của lần render mới nhất (có lotId hiện tại) mà không tạo lại hàng đợi.
  const latest = useRef({ send, onSaved });
  latest.current = { send, onSaved };
  const queue = useRef<CageSaveQueue | null>(null);
  if (!queue.current) {
    queue.current = new CageSaveQueue(
      (cage) => latest.current.send(cage),
      setPending,
      (sheet) => latest.current.onSaved(sheet),
      errorText,
      newOperationId,
    );
  }
  useEffect(() => {
    const current = queue.current!;
    current.setMuted(false);
    return () => current.setMuted(true);
  }, []);

  const add = useCallback((number: number, kg: number) => queue.current!.enqueue(number, kg), []);
  const retry = useCallback((operationId: string) => queue.current!.retry(operationId), []);
  const discard = useCallback((operationId: string) => queue.current!.discard(operationId), []);
  return { pending, add, retry, discard };
}
