import type { FunctionAccess, GrantedPermission, MyPermissions } from "@/features/auth/models/Permissions";
import { describe, expect, it } from "vitest";
import { FEATURE_ROUTES } from "@/constants/features";
import { ROLES } from "@/constants/roles";
import { allVisibleFeatures } from "@/features/dashboard/utils/roleMenu";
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
  it.each(["CULTIVATION_LOGS", "WATER_MEASUREMENTS", "SALES_INVOICES"])("kiểm riêng từng thao tác của %s trong đúng vùng", (code) => {
    const grant = (zoneId: string, row: Partial<GrantedPermission>) => ({
      zoneId, zoneCode: null, zoneName: null, allZones: false, role: "Nhân viên",
      permissions: [{ functionCode: code, canView: false, canCreate: false, canEdit: false, canDelete: false, otherPermissions: [], ...row }],
    });
    const permissions = { ...access([permission(code, ["View", "Create"])]), grants: [grant("a", { canView: true }), grant("b", { canCreate: true })] };
    expect(hasPermissionAction(permissions, code, "View", "a")).toBe(true);
    expect(hasPermissionAction(permissions, code, "Create", "a")).toBe(false);
    expect(hasPermissionAction(permissions, code, "Create", "b")).toBe(true);
    expect(hasPermissionAction(permissions, code, "View", "b")).toBe(false);
  });
});

describe("Quyền vào báo cáo và nhà cung cấp (HARVEST-04, PURCHASE-07)", () => {
  it("chỉ thêm Báo cáo sản lượng vào menu Quản lý vùng khi có quyền xem lô", () => {
    expect(allVisibleFeatures(access([permission("HARVEST_LOTS", ["Export"])]), ROLES.zoneManager)).not.toContain("reports");
    expect(allVisibleFeatures(access([permission("HARVEST_LOTS", ["View"])]), ROLES.zoneManager)).toContain("reports");
  });

  it("Chủ HTX mở Hồ sơ HTX qua mục Tổ chức sau khi dọn bộ Quản trị", () => {
    expect(ROLES).not.toHaveProperty("admin");
    expect(allVisibleFeatures({ ...access([]), isCooperativeOwner: true }, ROLES.owner)).toContain("cooperative");
    expect(FEATURE_ROUTES.cooperative).toBe("/manage/cooperative");
  });

  it("quyền đọc danh mục không cấp thêm, sửa hoặc mở công nợ nhà cung cấp", () => {
    const permissions = access([permission("SUPPLIERS", ["View"]), permission("SUPPLIER_PAYMENTS", ["Edit"])]);
    expect(hasPermissionAction(permissions, "SUPPLIERS", "Create")).toBe(false);
    expect(hasPermissionAction(permissions, "SUPPLIERS", "Edit")).toBe(false);
    expect(hasPermissionAction(permissions, "SUPPLIER_PAYMENTS", "View")).toBe(false);
    expect(canUseFeature(permissions, "supplierPayments")).toBe(false);
  });
});
