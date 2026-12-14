import type { MyPermissions } from "@/features/auth/models/Permissions";
import type { RoleKey } from "@/features/dashboard/models/Dashboard";
import type { Access, FeatureKey } from "@/models/Navigation";
import { hasFunction } from "@/features/auth/services/permissionsService";
import { hasSalesReturnPermission } from "@/features/sales/utils/salesReturn";
import { roleName } from "@/utils/labels";
import { hasPermissionAction } from "@/utils/permissionAction";

export const FEATURE_ACCESS: Record<FeatureKey, Access> = {
  workPlans: { functions: ["WORK_ASSIGNMENTS"] },
  salesProducts: { owner: true },
  myWork: { employee: true },
  leaveRequests: { functions: ["WORK_ASSIGNMENTS"], view: true },
  attendanceSettings: { owner: true },
  zones: { owner: true },
  cycles: { functions: ["CULTIVATION_CYCLES"] },
  nursery: { functions: ["CULTIVATION_CYCLES"] },
  seeding: { functions: ["CULTIVATION_CYCLES"] },
  cultivationLog: { functions: ["CULTIVATION_LOGS"] },
  water: { functions: ["WATER_MEASUREMENTS"] },
  raftMaterials: { owner: true },
  assignments: { functions: ["WORK_ASSIGNMENTS"], view: true },
  attendance: { functions: ["ATTENDANCE"], view: true },
  schedule: { functions: ["WORK_ASSIGNMENTS", "ATTENDANCE"], view: true },
  // Phiếu cân chỉ Chủ HTX xem và cân (chốt 03/12/2026); thương lái có màn riêng (`weighSlips`).
  portWeighing: { owner: true },
  // Kế hoạch thu hoạch: Chủ HTX và Quản lý vùng xem (HARVEST_PLANS View); ghi nhận thu cần thêm quyền ghi thu hoạch của vùng.
  harvestPlans: { functions: ["HARVEST_PLANS"], view: true },
  salesOrders: { functions: ["PURCHASE_REQUESTS"] },
  // Đơn đặt hàng (SALES_ORDERS, không theo vùng): Chủ HTX, Quản lý vùng lập đơn tại cảng.
  customerOrders: { owner: true, functions: ["SALES_ORDERS"] },
  invoices: { owner: true, functions: ["SALES_INVOICES"] },
  receivables: { functions: ["CUSTOMER_DEBTS"] },
  receipts: { functions: ["CUSTOMER_PAYMENTS"] },
  reconcile: { functions: ["CUSTOMER_PAYMENTS"] },
  // Trả lại tiền (`customer-payments/pay-back`) cần quyền tạo phiếu thu, không cần quyền khiếu nại.
  refunds: { functions: ["CUSTOMER_PAYMENTS"] },
  staff: { functions: ["LABOR_WORKERS"] },
  // Báo cáo sản lượng (`api/harvest-yield`) cần quyền xem lô thu hoạch; SALES_REPORTS chưa có API nào dùng.
  reports: { functions: ["HARVEST_LOTS"], view: true },
  orders: { trader: true },
  payment: { trader: true },
  weighSlips: { trader: true },
  myInvoices: { trader: true },
  claims: { trader: true, owner: true, functions: ["QUALITY_CLAIMS"] },
  accounts: { owner: true },
  permissions: { owner: true },
  auditLog: { owner: true },
  suppliers: { owner: true, functions: ["SUPPLIERS"] },
  purchases: { owner: true, functions: ["PURCHASE_RECEIPTS"] },
  supplierPayments: { owner: true, functions: ["SUPPLIER_PAYMENTS"], view: true },
  inputItems: { owner: true },
  traderRequests: { owner: true },
  cooperative: { owner: true },
  customers: { functions: ["CUSTOMERS"] },
  materialUsage: { functions: ["CULTIVATION_CYCLES"] },
  harvestSettings: { owner: true },
  bankAccount: { owner: true },
  // Truy vết (TRACE-02): Quản lý vùng và Chủ HTX; backend lọc theo vùng của lô.
  seedLots: { functions: ["PURCHASE_RECEIPTS"] },
  harvestLots: { functions: ["HARVESTS"] },
  oysterDisposals: { functions: ["PRODUCT_DISPOSALS"] },
  lotTrace: { owner: true, functions: ["LOT_TRACING"] },
  // Xuất dùng (INPUT_ISSUES): Quản lý vùng lập phiếu ở vùng mình; xuất hủy vật tư và thẻ kho để bản web.
  inputUses: { owner: true, functions: ["INPUT_ISSUES"] },
  trace: { everyone: true },
};

export function canUseFeature(permissions: MyPermissions, key: FeatureKey): boolean {
  const access = FEATURE_ACCESS[key];
  if (access.everyone) return true;
  if (access.employee && (permissions.subjectType === "Staff" || permissions.isCooperativeOwner)) return true;
  if (access.owner && permissions.isCooperativeOwner) return true;
  if (access.trader && permissions.subjectType === "Trader") return true;
  if (key === "invoices" && hasSalesReturnPermission(permissions, "View")) return true;
  return access.functions?.some((code) => access.view
    ? hasPermissionAction(permissions, code, "View") : hasFunction(permissions, code)) ?? false;
}

/**
 * Vai trò gần nhất để chọn bộ chức năng hiện trên trang chủ. Mobile không có vai trò Kế toán (chốt 07/12/2026, việc kế toán làm
 * trên web): tài khoản chỉ có vai trò Kế toán dùng bộ chức năng của Nhân viên, vẫn lọc theo quyền thật.
 */
export function roleKeyFor(permissions: MyPermissions): RoleKey {
  if (permissions.isCooperativeOwner) return "owner";
  if (permissions.subjectType === "Trader") return "trader";
  const roles = permissions.grants.map((g) => g.role.toLowerCase());
  if (roles.some((r) => r.includes("zone manager") || r.includes("quản lý vùng"))) return "zoneManager";
  return "staff";
}

/** Tên vai trò hiện trên trang chủ và tài khoản: nhân viên thấy các vai trò và vùng được cấp. */
export function describeGrants(permissions: MyPermissions): string {
  if (permissions.isCooperativeOwner) return "Chủ HTX, toàn HTX";
  if (permissions.subjectType === "Trader") return "Thương lái";
  if (permissions.grants.length === 0) return "Nhân viên, chưa có quyền quản lý vùng";
  return permissions.grants.map((g) => `${roleName(g.role)}, ${g.allZones ? "toàn HTX" : (g.zoneName ?? g.zoneCode ?? "một vùng")}`).join("; ");
}
