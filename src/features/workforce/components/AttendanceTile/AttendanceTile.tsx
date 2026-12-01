import type { AttendanceDay } from "@/features/workforce/models/Attendance";
import type { TodayJob } from "@/features/workforce/models/AttendanceSession";
import { useEffect, useState } from "react";
import { useLocation } from "zmp-ui";
import { AreaCard } from "@/components/AreaCard/AreaCard";
import { Badge } from "@/components/Badge/Badge";
import { myWorkDayInvitations } from "@/features/workforce/services/workDayInvitationService";
import { myWork } from "@/features/workforce/services/workforceService";
import { todayJobs } from "@/features/workforce/utils/todayWork";
import { attendanceStatus, clock } from "@/features/workforce/utils/workText";
import { useScan } from "@/hooks/useScan";
import { isApiError } from "@/services/errors";
import { todayIso } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

type Today = { jobs: TodayJob[]; attendance: AttendanceDay | null };

/**
 * Trang chủ của nhân viên: ô "Chấm công · Quét mã" mở máy quét QR để điểm danh, và thẻ "Việc hôm nay" (kế hoạch, giờ, đã vào ca hay ra ca chưa). Tải lại mỗi
 * khi trở về trang chủ, vì nhân viên vừa quét xong. Chỉ hiện cho tài khoản nhân viên (trang chủ kiểm tra như "Công việc của tôi") và sau khi máy chủ đã trả lời; hồ sơ nhân viên không có (403) thì không hiện gì; lỗi mạng thì vẫn hiện ô quét, thiếu thẻ việc.
 * Trạng thái vào, ra là của cả ngày (một nhân viên có thể có nhiều kế hoạch trong ngày).
 */
export function AttendanceTile() {
  const scan = useScan();
  const { pathname } = useLocation();
  const [today, setToday] = useState<Today | null>(null);
  // Ẩn tới khi có trả lời đầu tiên của máy chủ, để tài khoản không có hồ sơ nhân viên không thấy ô nháy lên rồi biến mất.
  const [hidden, setHidden] = useState(true);

  const atHome = pathname === "/";
  useEffect(() => {
    if (!atHome) return;
    let alive = true;
    const day = todayIso();
    Promise.all([myWorkDayInvitations(), myWork(day, day).catch(() => null)]).then(
      ([rows, work]) => {
        if (!alive) return;
        setHidden(!!work && work.employeeId === null);
        setToday({ jobs: todayJobs(rows, day), attendance: work?.attendance.find((a) => a.date === day) ?? null });
      },
      (error) => { if (alive) { setHidden(isApiError(error) && error.status === 403); setToday(null); } },
    );
    return () => { alive = false; };
  }, [atHome]);

  if (hidden) return null;
  const jobs = today?.jobs ?? [];
  const attendance = today?.attendance ?? null;
  return <>
    <AreaCard area="people" title="Chấm công · Quét mã" hint="Quét mã QR của người phụ trách khi vào ca và ra ca" onClick={() => void scan()} />
    {jobs.length > 0 && <div className="card form today-work">
      <h3 className="block__title">Việc hôm nay</h3>
      {jobs.map((job) => <div key={job.planId}>
        <p className="scan-result__line">{job.planCode} · {job.place}</p>
        <p className="form__hint">{job.hours}</p>
      </div>)}
      <div><Badge {...attendanceStatus({ checkedInAt: attendance?.checkedInAt ?? null, checkedOutAt: attendance?.checkedOutAt ?? null })} /></div>
      <p className="form__hint">Vào: {clock(attendance?.checkedInAt)} · Ra: {clock(attendance?.checkedOutAt)}</p>
    </div>}
  </>;
}
