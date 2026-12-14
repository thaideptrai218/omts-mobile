import type { FunctionAccess, GrantedPermission, MyPermissions } from "@/features/auth/models/Permissions";
import { describe, expect, it } from "vitest";
import { canReviewRequest, REQUEST_STATUS } from "@/features/workforce/utils/workText";
import { canUseFeature } from "./featureAccess";
import { hasPermissionAction } from "./permissionAction";

const access = (functions: FunctionAccess[]): MyPermissions => ({
  accountId: "1", subjectType: "Staff", isCooperativeOwner: false, functions, grants: [],
});
const permission = (code: string, actions: string[]): FunctionAccess => ({ function: code, name: code, actions, allZones: false, zoneIds: ["a"] });

describe("Quyền phân công và duyệt yêu cầu nhân viên (LABOR-05)", () => {
  it("chỉ mở chấm công cho người có quyền xem chấm công mà thiếu quyền xem phân công", () => {
    const permissions = access([permission("ATTENDANCE", ["View", "Edit"]), permission("WORK_ASSIGNMENTS", ["Create"])]);
    expect(canUseFeature(permissions, "attendance")).toBe(true);
    expect(canUseFeature(permissions, "assignments")).toBe(false);
    expect(canUseFeature(permissions, "leaveRequests")).toBe(false);
  });

  it("chỉ hiện nút quyết định cho yêu cầu chờ duyệt khi có quyền sửa chấm công", () => {
    const viewer = access([permission("ATTENDANCE", ["View"])]);
    const manager = access([permission("ATTENDANCE", ["View", "Edit"]), permission("WORK_ASSIGNMENTS", ["View"])]);
    expect(canUseFeature(manager, "leaveRequests")).toBe(true);
    expect(canReviewRequest(REQUEST_STATUS.awaiting, hasPermissionAction(viewer, "ATTENDANCE", "Edit"))).toBe(false);
    expect(canReviewRequest(REQUEST_STATUS.awaiting, hasPermissionAction(manager, "ATTENDANCE", "Edit"))).toBe(true);
    expect(canReviewRequest(REQUEST_STATUS.approved, true)).toBe(false);
    expect(hasPermissionAction({ ...viewer, isCooperativeOwner: true }, "ATTENDANCE", "Edit")).toBe(true);
  });
});

describe("Quyền đọc theo vùng (BR-FARM-08)", () => {
  it("kiểm riêng từng thao tác của vai trò trong đúng vùng", () => {
    const grant = (zoneId: string, row: Partial<GrantedPermission>) => ({
      zoneId, zoneCode: null, zoneName: null, allZones: false, role: "Nhân viên",
      permissions: [{ functionCode: "CULTIVATION_LOGS", canView: false, canCreate: false, canEdit: false, canDelete: false, otherPermissions: [], ...row }],
    });
    const permissions = { ...access([permission("CULTIVATION_LOGS", ["View", "Create"])]), grants: [grant("a", { canView: true }), grant("b", { canCreate: true })] };
    expect(hasPermissionAction(permissions, "CULTIVATION_LOGS", "View", "a")).toBe(true);
    expect(hasPermissionAction(permissions, "CULTIVATION_LOGS", "Create", "a")).toBe(false);
    expect(hasPermissionAction(permissions, "CULTIVATION_LOGS", "Create", "b")).toBe(true);
    expect(hasPermissionAction(permissions, "CULTIVATION_LOGS", "View", "b")).toBe(false);
  });
});
