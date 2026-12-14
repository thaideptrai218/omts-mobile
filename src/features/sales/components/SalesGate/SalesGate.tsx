import { useAtomValue } from "jotai";
import { Fragment, type ReactNode } from "react";
import { Empty } from "@/components/Empty/Empty";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { hasFunction } from "@/features/auth/services/permissionsService";
import { permissionsAtom, sessionAtom } from "@/features/auth/state/authAtoms";
import { hasSalesReturnPermission } from "@/features/sales/utils/salesReturn";

const MODE_FUNCTION = { inbox: "PURCHASE_REQUESTS", orders: "SALES_ORDERS", invoices: "SALES_INVOICES" } as const;

/** Cổng của các màn mua bán: thương lái, hộp yêu cầu mua, màn chỉ Chủ HTX, đơn đặt hàng và hóa đơn bán (máy chủ kiểm tra lại từng thao tác). */
export default function SalesGate({ mode, children }: {
  mode: "trader" | "inbox" | "owner" | "orders" | "invoices" | "invoice-list" | "return-view" | "return-create";
  children: ReactNode;
}) {
  const session = useAtomValue(sessionAtom); const p = useAtomValue(permissionsAtom);
  if (!session) return <ManagePage title="Mua bán"><Empty title="Vui lòng liên kết tài khoản" /></ManagePage>;
  if (!p || p.accountId !== session.accountId) return <ManagePage title="Mua bán"><PermissionsPending /></ManagePage>;
  const allowed = mode === "trader" ? p.subjectType === "Trader" : mode === "owner" ? p.isCooperativeOwner
    : mode === "return-view" ? hasSalesReturnPermission(p, "View")
    : mode === "return-create" ? hasSalesReturnPermission(p, "Create")
    : mode === "invoice-list" ? p.isCooperativeOwner || hasFunction(p, "SALES_INVOICES") || hasSalesReturnPermission(p, "View")
    : p.isCooperativeOwner || hasFunction(p, MODE_FUNCTION[mode]);
  if (!allowed) return <ManagePage title="Mua bán"><Empty icon="zi-lock" title="Bạn chưa có quyền dùng chức năng này" /></ManagePage>;
  // Fragment, không bọc div: thẻ bọc làm trang mất chiều cao nên thanh "Quay lại" và nút chân màn hình không dính được.
  return <Fragment key={session.accountId}>{children}</Fragment>;
}
