import type { AreaKey, FeatureKey } from "@/models/Navigation";

/** Khu vực của từng chức năng: quyết định màu ô biểu tượng và màu đầu trang của màn đó. */
export const FEATURE_AREA: Record<FeatureKey, AreaKey> = {
  zones: "farm", cycles: "farm", nursery: "farm", seeding: "farm", cultivationLog: "farm", water: "farm",
  raftMaterials: "farm", materialUsage: "farm", harvestSettings: "farm", trace: "farm", lotTrace: "farm", harvestLots: "farm", oysterDisposals: "farm", seedLots: "farm",
  suppliers: "buy", purchases: "buy", supplierPayments: "buy", inputItems: "buy", inputUses: "buy",
  customerOrders: "sell", invoices: "sell", salesOrders: "sell", salesProducts: "sell", receivables: "sell", receipts: "sell", reconcile: "sell", refunds: "sell",
  orders: "sell", payment: "sell", weighSlips: "sell", myInvoices: "sell", claims: "sell", portWeighing: "sell", harvestPlans: "sell",
  customers: "sell", bankAccount: "sell",
  workPlans: "people", myWork: "people", leaveRequests: "people", attendanceSettings: "people", assignments: "people",
  attendance: "people", schedule: "people",
  staff: "org", accounts: "org", permissions: "org", cooperative: "org", traderRequests: "org", settings: "org",
  auditLog: "org", reports: "org",
};

const PATH_AREAS: [string, AreaKey][] = [
  ["/manage/zones", "farm"], ["/manage/water", "farm"], ["/manage/rafts", "farm"], ["/manage/licenses", "farm"],
  ["/manage/raft-costs", "farm"], ["/manage/cycles", "farm"], ["/trace", "farm"], ["/manage/lot-trace", "farm"],
  ["/manage/nursery", "farm"], ["/manage/material-usages", "farm"], ["/manage/harvest-settings", "farm"], ["/manage/harvest-lots", "farm"], ["/manage/seed-lots", "farm"], ["/manage/cultivation-logs", "farm"], ["/manage/disposals", "farm"],
  ["/manage/purchases", "buy"], ["/manage/supplier", "buy"], ["/manage/input-items", "buy"], ["/manage/input-uses", "buy"],
  ["/manage/sales-orders", "sell"], ["/manage/purchase-requests", "sell"], ["/manage/sales-products", "sell"], ["/account/purchases", "sell"],
  ["/manage/weighings", "sell"], ["/manage/harvest-plans", "sell"], ["/manage/invoices", "sell"], ["/account/weighings", "sell"], ["/account/invoices", "sell"],
  ["/manage/customers", "sell"], ["/manage/customer-debts", "sell"], ["/manage/customer-payments", "sell"], ["/manage/bank-account", "sell"],
  ["/manage/quality-claims", "sell"], ["/account/claims", "sell"],
  ["/manage/work-plans", "people"], ["/account/attendance-scan", "people"], ["/manage/workforce", "people"], ["/manage/leave-requests", "people"],
  ["/manage/attendance-settings", "people"], ["/account/work", "people"], ["/account/work-invitations", "people"],
  ["/manage/employees", "org"], ["/manage/accounts", "org"], ["/manage/roles", "org"], ["/manage/cooperative", "org"],
  ["/account/trader-requests", "org"], ["/manage/reports", "org"], ["/manage/audit-log", "org"],
];

/** Khu vực của một đường dẫn. Màn không thuộc khu vực nào (hồ sơ, thông báo...) trả về undefined và dùng màu biển. */
export function areaForPath(pathname: string): AreaKey | undefined {
  const found = PATH_AREAS.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`) || (prefix === "/manage/supplier" && pathname.startsWith(prefix)));
  if (found) return found[1];
  const feature = /^\/(?:feature|mock)\/([^/]+)/.exec(pathname)?.[1];
  return feature && feature in FEATURE_AREA ? FEATURE_AREA[feature as FeatureKey] : undefined;
}
