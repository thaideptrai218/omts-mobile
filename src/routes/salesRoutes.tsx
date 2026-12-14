import type { ManageRoute } from "@/models/Navigation";
import { lazyPage } from "@/routes/lazyPage";

/** Bán hàng: đơn đặt hàng, yêu cầu mua, cân ở cảng, hóa đơn, khách hàng, công nợ, phiếu thu, tài khoản nhận tiền, khiếu nại. */
export const ROUTES: ManageRoute[] = [
  { path: "/account/purchases", element: lazyPage(() => import("@/features/sales/pages/MyPurchasesPage")) },
  { path: "/account/weighings", element: lazyPage(() => import("@/features/sales/pages/MyWeighingsPage")) },
  { path: "/account/weighings/:sheetId", element: lazyPage(() => import("@/features/sales/pages/MyWeighingSheetPage")) },
  { path: "/account/invoices", element: lazyPage(() => import("@/features/sales/pages/MyInvoicesPage")) },
  { path: "/account/invoices/:id/pay", element: lazyPage(() => import("@/features/sales/pages/PayInvoicePage")) },
  { path: "/manage/purchase-requests", element: lazyPage(() => import("@/features/sales/pages/PurchaseRequestsPage")) },
  // Đơn đặt hàng: "new" đứng trước `:id`.
  { path: "/manage/sales-orders", element: lazyPage(() => import("@/features/sales/pages/SalesOrdersPage")) },
  { path: "/manage/sales-orders/new", element: lazyPage(() => import("@/features/sales/pages/SalesOrderFormPage")) },
  { path: "/manage/sales-orders/:id", element: lazyPage(() => import("@/features/sales/pages/SalesOrderDetailPage")) },
  { path: "/manage/sales-orders/:id/edit", element: lazyPage(() => import("@/features/sales/pages/SalesOrderFormPage")) },
  { path: "/manage/sales-orders/:orderId/invoice", element: lazyPage(() => import("@/features/sales/pages/InvoiceFormPage")) },
  { path: "/manage/sales-products", element: lazyPage(() => import("@/features/sales/pages/SalesProductsPage")) },
  { path: "/manage/weighings", element: lazyPage(() => import("@/features/sales/pages/WeighingsPage")) },
  { path: "/manage/weighings/:lotId", element: lazyPage(() => import("@/features/sales/pages/LotSheetsPage")) },
  { path: "/manage/weighings/:lotId/sheets/:sheetId", element: lazyPage(() => import("@/features/sales/pages/WeighingSheetPage")) },
  { path: "/manage/invoices", element: lazyPage(() => import("@/features/sales/pages/InvoicesPage")) },
  // CLAIM-03: tên danh sách cố định đứng trước mã hóa đơn.
  { path: "/manage/invoices/returns", element: lazyPage(() => import("@/features/sales/pages/SalesReturnsPage")) },
  { path: "/manage/invoices/returns/:id", element: lazyPage(() => import("@/features/sales/pages/SalesReturnDetailPage")) },
  { path: "/manage/invoices/:id/return", element: lazyPage(() => import("@/features/sales/pages/SalesReturnFormPage")) },
  { path: "/manage/invoices/:id/edit", element: lazyPage(() => import("@/features/sales/pages/InvoiceFormPage")) },
  { path: "/manage/invoices/:id", element: lazyPage(() => import("@/features/sales/pages/InvoiceDetailPage")) },
  { path: "/manage/customers", element: lazyPage(() => import("@/features/customers/pages/CustomersPage")) },
  { path: "/manage/customers/new", element: lazyPage(() => import("@/features/customers/pages/CustomerFormPage")) },
  { path: "/manage/customers/:id", element: lazyPage(() => import("@/features/customers/pages/CustomerDetailPage")) },
  { path: "/manage/customers/:id/edit", element: lazyPage(() => import("@/features/customers/pages/CustomerFormPage")) },
  { path: "/manage/customers/:id/merge", element: lazyPage(() => import("@/features/customers/pages/CustomerMergePage")) },
  { path: "/manage/customer-debts", element: lazyPage(() => import("@/features/customers/pages/CustomerDebtsPage")) },
  { path: "/manage/customer-debts/:customerId", element: lazyPage(() => import("@/features/customers/pages/CustomerDebtPage")) },
  // Ba đường dẫn cố định đứng trước `:id`.
  { path: "/manage/customer-payments/new", element: lazyPage(() => import("@/features/finance/pages/ReceiptFormPage")) },
  { path: "/manage/customer-payments/pay-back", element: lazyPage(() => import("@/features/finance/pages/PayBackPage")) },
  { path: "/manage/customer-payments/awaiting", element: lazyPage(() => import("@/features/finance/pages/AwaitingPaymentsPage")) },
  { path: "/manage/customer-payments/:id", element: lazyPage(() => import("@/features/finance/pages/CustomerPaymentDetailPage")) },
  { path: "/manage/bank-account", element: lazyPage(() => import("@/features/finance/pages/BankAccountPage")) },
  { path: "/account/claims", element: lazyPage(() => import("@/features/claims/pages/ClaimsPage")) },
  { path: "/account/claims/new", element: lazyPage(() => import("@/features/claims/pages/ClaimFormPage")) },
  { path: "/account/claims/:id", element: lazyPage(() => import("@/features/claims/pages/ClaimDetailPage")) },
  { path: "/manage/quality-claims", element: lazyPage(() => import("@/features/claims/pages/QualityClaimsPage")) },
  { path: "/manage/quality-claims/:id", element: lazyPage(() => import("@/features/claims/pages/QualityClaimDetailPage")) },
  // BF-05.1: Chủ HTX thực hiện khiếu nại đã thống nhất, nhận hàng trả về hoặc ghi giảm giá vào hóa đơn.
  { path: "/manage/quality-claims/:id/return", element: lazyPage(() => import("@/features/claims/pages/ClaimReturnPage")) },
  { path: "/manage/quality-claims/:id/price-cut", element: lazyPage(() => import("@/features/claims/pages/ClaimPriceCutPage")) },
];
