import type { PlanLockRequest } from "@/features/workforce/utils/workPlanText";
import { useEffect, useState } from "react";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { getWorkDayPlan, lockWorkDayPlan } from "@/features/workforce/services/workDayPlanService";
import { shortfallOf } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";

/**
 * Hỏi chốt lịch ngay từ màn ghi nhận khi máy chủ từ chối vì kế hoạch chưa chốt (PLAN_NOT_LOCKED). Hiện câu của máy chủ; bấm
 * "Chốt lịch ngay" thì tải kế hoạch (lấy phiên bản mới) rồi chốt. Kế hoạch còn thiếu người thì máy chủ trả CONFIRM_SHORT: sheet
 * hỏi lại "Còn thiếu n người, vẫn chốt?" rồi gửi với `confirmShort`. Chốt xong gọi `onLocked`; màn ghi nhận giữ nguyên phiếu đã nhập để
 * người dùng bấm lưu lại.
 */
export function LockPlanSheet({ request, onClose, onLocked }: { request: PlanLockRequest | null; onClose: () => void; onLocked: (planCode: string) => void }) {
  const { busy, run } = useAction();
  // Số người còn thiếu khi máy chủ hỏi lại; null là chưa hỏi.
  const [missing, setMissing] = useState<number | null>(null);
  useEffect(() => { setMissing(null); }, [request?.planId]);

  const lock = async () => {
    if (!request) return;
    const confirmShort = missing !== null;
    const locked = await run(async () => {
      const plan = await getWorkDayPlan(request.planId);
      try {
        return await lockWorkDayPlan(plan, confirmShort);
      } catch (e) {
        const short = shortfallOf(e);
        if (confirmShort || short === null) throw e;
        setMissing(short);
        return null;
      }
    });
    if (!locked) return;
    setMissing(null);
    onLocked(locked.code);
  };

  return <ConfirmSheet visible={request !== null} busy={busy} title={missing ? "Vẫn chốt lịch?" : "Chốt lịch trước"} confirmText={missing ? "Vẫn chốt lịch" : "Chốt lịch ngay"}
    message={<p>{request?.sentence}{missing ? ` Còn thiếu ${missing} người, vẫn chốt?` : ""} Chốt lịch: lời mời chưa trả lời sẽ không thành công và cả đội nhận thông báo. Phiếu bạn đã nhập vẫn còn, chốt xong bấm lưu lại.</p>}
    onClose={() => { if (!busy) onClose(); }} onConfirm={() => void lock()} />;
}
