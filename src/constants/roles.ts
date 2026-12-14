import type { Role, RoleKey } from "@/features/dashboard/models/Dashboard";

/** Chức năng hiện trên trang chủ theo vai trò. Số liệu thật chỉ lấy từ API, không để số mẫu ở đây. */
export const ROLES: Record<RoleKey, Role> = {
  owner: {
    key: "owner",
    label: "Chủ HTX",
    actions: ["zones", "cycles", "salesOrders", "workPlans", "receivables", "staff", "trace", "reports"],
    actionGroups: [
      { title: "Vùng nuôi", hint: "Bè, chu kỳ nuôi, nước biển", area: "farm", actions: ["zones", "cycles", "seedLots", "nursery", "seeding", "cultivationLog", "water", "raftMaterials", "materialUsage", "harvestLots", "oysterDisposals", "harvestSettings", "lotTrace", "trace"] },
      { title: "Mua hàng", hint: "Phiếu nhập, vật tư", area: "buy", actions: ["purchases", "suppliers", "supplierPayments", "inputItems", "inputUses"] },
      { title: "Bán hàng", hint: "Đơn hàng, thương lái đặt mua", area: "sell", actions: ["customerOrders", "invoices", "salesOrders", "harvestPlans", "portWeighing", "salesProducts", "customers", "claims"] },
      { title: "Thu tiền", hint: "Công nợ, phiếu thu", area: "sell", actions: ["receivables", "receipts", "reconcile", "refunds", "bankAccount"] },
      { title: "Nhân công", hint: "Chấm công, nghỉ phép", area: "people", actions: ["workPlans", "assignments", "attendance", "leaveRequests", "attendanceSettings", "myWork"] },
      { title: "Tổ chức", hint: "Nhân sự, tài khoản, báo cáo", area: "org", actions: ["staff", "accounts", "permissions", "traderRequests", "cooperative", "reports", "auditLog"] },
    ],
  },
  zoneManager: {
    key: "zoneManager",
    label: "Quản lý vùng",
    actions: ["water", "purchases", "suppliers", "workPlans", "assignments", "attendance", "myWork", "cycles", "seedLots", "nursery", "seeding", "cultivationLog", "harvestPlans", "harvestLots", "oysterDisposals", "customerOrders", "invoices", "materialUsage", "inputUses", "customers", "claims", "lotTrace", "trace"],
  },
  staff: {
    key: "staff",
    label: "Nhân viên",
    actions: ["myWork", "schedule", "water", "purchases", "suppliers", "assignments", "attendance", "cultivationLog"],
  },
  trader: {
    key: "trader",
    label: "Thương lái",
    actions: ["orders", "weighSlips", "myInvoices", "payment", "claims", "trace"],
  },
  admin: {
    key: "admin",
    label: "Quản trị hệ thống",
    actions: ["accounts", "permissions", "zones", "auditLog", "settings"],
    note: "Các thao tác quản trị đầy đủ nằm trên bản web.",
  },
  viewer: {
    key: "viewer",
    label: "Người xem QR",
    actions: [],
  },
};
