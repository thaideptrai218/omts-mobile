import { useAtomValue } from "jotai";
import { Fragment, type ReactNode } from "react";
import { Empty } from "@/components/Empty/Empty";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { hasFunction } from "@/features/auth/services/permissionsService";
import { permissionsAtom, sessionAtom } from "@/features/auth/state/authAtoms";
import { hasPermissionAction } from "@/utils/permissionAction";

/**
 * Chỉ tải dữ liệu khi đã xác định tài khoản và quyền. Danh sách yêu cầu nhân viên (SCR-LABOR-03) cần quyền xem Phân công.
 */
export default function WorkforceGate({ mode, children }: { mode: "personal" | "manager" | "board" | "requests" | "owner"; children: ReactNode }) {
  const session = useAtomValue(sessionAtom);
  const permissions = useAtomValue(permissionsAtom);
  if (!session) return <ManagePage title="Công việc"><Empty title="Vui lòng liên kết tài khoản" /></ManagePage>;
  if (!permissions || permissions.accountId !== session.accountId) return <ManagePage title="Công việc"><PermissionsPending /></ManagePage>;
  const seesAssignments = hasPermissionAction(permissions, "WORK_ASSIGNMENTS", "View");
  const allowed = mode === "owner" ? permissions.isCooperativeOwner
    : mode === "personal" ? permissions.subjectType === "Staff" || permissions.isCooperativeOwner
    : mode === "requests" ? seesAssignments
    : mode === "board" ? seesAssignments || hasPermissionAction(permissions, "ATTENDANCE", "View")
    : permissions.isCooperativeOwner || hasFunction(permissions, "WORK_ASSIGNMENTS") || hasFunction(permissions, "ATTENDANCE");
  if (!allowed) return <ManagePage title="Công việc"><Empty icon="zi-lock" title="Bạn chưa có quyền dùng chức năng này" /></ManagePage>;
  // Fragment, không bọc div: thẻ bọc làm trang mất chiều cao nên thanh "Quay lại" và nút chân màn hình không dính được.
  return <Fragment key={session.accountId}>{children}</Fragment>;
}
