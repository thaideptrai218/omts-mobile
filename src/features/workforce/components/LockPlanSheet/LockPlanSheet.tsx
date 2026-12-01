import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useEffect, useState } from "react";
import { useSnackbar } from "zmp-ui";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { lockWorkDayPlan } from "@/features/workforce/services/workDayPlanService";
import { shortfallOf } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";

/**
 * Kế hoạch cần chốt. `missing`: số người đang thiếu theo dữ liệu trên màn (0 khi đủ hoặc chưa biết; máy chủ vẫn hỏi lại nếu thiếu).
 * `reason`: câu máy chủ từ chối thao tác vì lịch chưa chốt; có câu này thì sheet nói rõ và nhắc người dùng làm lại thao tác sau khi chốt.
 */
export type LockTarget = { planId: string; planCode: string | null; rowVersion?: string; missing: number; reason?: string };

/**
 * Hỏi rồi chốt lịch của một kế hoạch (người phụ trách hoặc Chủ HTX): lời mời chưa trả lời thành "Không thành công", không mời thêm được,
 * cả đội được báo và mã QR điểm danh mở. Kế hoạch còn thiếu người thì hỏi "Còn thiếu n người, vẫn chốt?" rồi gửi `confirmShort`; số thiếu
 * lấy từ máy chủ (409 CONFIRM_SHORT) nên đúng cả khi dữ liệu trên màn đã cũ. Dùng ở nút "Chốt lịch" và khi một thao tác chấm công bị
 * từ chối vì lịch chưa chốt ("Chốt lịch ngay").
 */
export function LockPlanSheet({ target, onClose, onLocked }: {
  target: LockTarget | null;
  onClose: () => void;
  onLocked: (plan: WorkDayPlan) => void;
}) {
  const { openSnackbar } = useSnackbar();
  const { busy, run } = useAction();
  // Số người thiếu do máy chủ báo sau lần chốt đầu; ghi đè số trên màn.
  const [serverMissing, setServerMissing] = useState<number | null>(null);
  const planId = target?.planId;
  useEffect(() => { setServerMissing(null); }, [planId]);

  const missing = serverMissing ?? target?.missing ?? 0;
  const lock = async (confirmShort: boolean) => {
    if (!target) return;
    const updated = await run(async () => {
      try {
        return await lockWorkDayPlan({ id: target.planId, rowVersion: target.rowVersion }, confirmShort);
      } catch (e) {
        const short = shortfallOf(e);
        if (confirmShort || short === null) throw e;
        setServerMissing(short);
        return null;
      }
    });
    // Lỗi khác (kế hoạch đã đổi, đã bắt đầu làm...) đã hiện ở thông báo: đóng sheet. Thiếu người thì giữ sheet để hỏi lại.
    if (updated === undefined) { onClose(); return; }
    if (updated === null) return;
    openSnackbar({
      text: `Đã chốt lịch ${updated.code}. Cả đội được báo; mã QR điểm danh đã mở.${target.reason ? " Bạn làm lại thao tác vừa rồi." : ""}`,
      type: "success",
      duration: 5000,
    });
    onLocked(updated);
  };

  const code = target?.planCode ?? "";
  return <ConfirmSheet visible={target !== null} busy={busy} title={missing > 0 ? "Vẫn chốt lịch?" : "Chốt lịch?"}
    confirmText={target?.reason ? "Chốt lịch ngay" : missing > 0 ? "Vẫn chốt lịch" : "Chốt lịch"}
    message={<>
      {target?.reason && <p>{target.reason}</p>}
      <p>{missing > 0 ? `Còn thiếu ${missing} người, vẫn chốt? ` : ""}Chốt lịch {code}: lời mời chưa trả lời sẽ không thành công, không mời thêm người được và cả đội nhận thông báo “Lịch đã chốt”. Muốn thêm người, bạn mở lại lịch.</p>
    </>}
    onClose={() => { if (!busy) onClose(); }} onConfirm={() => void lock(missing > 0)} />;
}
