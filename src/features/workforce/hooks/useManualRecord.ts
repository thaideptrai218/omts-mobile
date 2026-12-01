import type { PlanMember, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useState } from "react";
import { useSnackbar } from "zmp-ui";
import type { AttendanceMark } from "@/features/workforce/components/AttendanceMarkSheet/AttendanceMarkSheet";
import { recordForMember } from "@/features/workforce/services/workDayPlanService";
import { needsManualReason } from "@/features/workforce/utils/attendanceScanText";
import { clock } from "@/features/workforce/utils/workText";
import { planPlace } from "@/features/workforce/utils/workPlanText";
import { errorText } from "@/utils/errorText";

type Mark = AttendanceMark & { memberId: string };

/**
 * Điểm danh hộ (ghi tay) một người trong kế hoạch, vào ca hoặc ra ca. Người từng bị từ chối khi quét thì máy chủ đòi lý do (400 field "Reason"):
 * màn mở với `refused` true thì hỏi lý do ngay, còn không thì ô lý do hiện ra khi máy chủ đòi. Dùng chung cho danh sách điểm danh và màn mã QR.
 */
export function useManualRecord(plan: WorkDayPlan, onPlan: (plan: WorkDayPlan) => void) {
  const { openSnackbar } = useSnackbar();
  const [mark, setMark] = useState<Mark | null>(null);
  const [reason, setReason] = useState("");
  const [reasonRequired, setReasonRequired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const open = (member: Pick<PlanMember, "id" | "name" | "checkInAt">, out: boolean, refused = false) => {
    setMark({ memberId: member.id, name: member.name, detail: planPlace(plan), out, checkedIn: !!member.checkInAt });
    setReason("");
    setReasonRequired(refused);
    setError("");
  };
  const close = () => { if (!busy) { setMark(null); setError(""); } };

  const record = async () => {
    if (!mark || busy) return;
    const text = reason.trim();
    if (reasonRequired && !text) { setError("Nhập lý do ghi tay: người này đã bị từ chối khi quét."); return; }
    setBusy(true);
    setError("");
    try {
      const updated = await recordForMember(plan.id, mark.memberId, mark.out ? "CheckOut" : "CheckIn", text || undefined);
      setMark(null);
      onPlan(updated);
      const done = updated.members?.find((m) => m.id === mark.memberId);
      const at = mark.out ? done?.checkOutAt : done?.checkInAt;
      openSnackbar({ text: `Đã điểm danh hộ ${mark.name}: ${mark.out ? "ra ca" : "vào ca"}${at ? ` lúc ${clock(at)}` : ""}.`, type: "success", duration: 4000 });
    } catch (e) {
      if (needsManualReason(e)) {
        setReasonRequired(true);
        setError("Người này đã bị từ chối khi quét. Nhập lý do ghi tay rồi bấm xác nhận lại.");
      } else setError(errorText(e));
    } finally { setBusy(false); }
  };

  return { mark, reason, setReason, reasonRequired, busy, error, open, close, record };
}
