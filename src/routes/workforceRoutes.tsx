import type { ManageRoute } from "@/models/Navigation";
import { EMPLOYEE_WORK_ENABLED } from "@/constants/features";
import { lazyPage } from "@/routes/lazyPage";

/** Nhân công: kế hoạch ngày làm, phân công, chấm công, nghỉ phép. Bảng lương và giá công chỉ có trên bản web. */
export const ROUTES: ManageRoute[] = [
  { path: "/manage/work-plans", element: lazyPage(() => import("@/features/workforce/pages/WorkDayPlansPage")) },
  { path: "/account/attendance-scan", element: lazyPage(() => import("@/features/workforce/pages/AttendanceScanPage")) },
  // Lời mời làm việc của nhân viên: gọi API bằng phiên tài khoản nên không phụ thuộc màn "Công việc của tôi".
  { path: "/account/work-invitations", element: lazyPage(() => import("@/features/workforce/pages/WorkInvitationsPage")) },
  ...(EMPLOYEE_WORK_ENABLED ? [{ path: "/account/work", element: lazyPage(() => import("@/features/workforce/pages/MyWorkPage")) }] : []),
  { path: "/manage/workforce", element: lazyPage(() => import("@/features/workforce/pages/WorkforcePage")) },
  { path: "/manage/leave-requests", element: lazyPage(() => import("@/features/workforce/pages/LeaveRequestsPage")) },
  { path: "/manage/attendance-settings", element: lazyPage(() => import("@/features/workforce/pages/AttendanceSettingsPage")) },
];
