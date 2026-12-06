import { useAtomValue } from "jotai";
import { Fragment, type ReactNode } from "react";
import { Empty } from "@/components/Empty/Empty";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { hasFunction } from "@/features/auth/services/permissionsService";
import { permissionsAtom, sessionAtom } from "@/features/auth/state/authAtoms";

/** Cổng của các màn mua bán: thương lái, hộp yêu cầu mua, màn chỉ Chủ HTX, và đơn đặt hàng (SALES_ORDERS, máy chủ kiểm tra lại từng thao tác). */
export default function SalesGate({ mode, children }: { mode: "trader" | "inbox" | "owner" | "orders"; children: ReactNode }) {
  const session = useAtomValue(sessionAtom); const p = useAtomValue(permissionsAtom);
  if (!session) return <ManagePage title="Mua bán"><Empty title="Vui lòng liên kết tài khoản" /></ManagePage>;
  if (!p || p.accountId !== session.accountId) return <ManagePage title="Mua bán"><PermissionsPending /></ManagePage>;
  const allowed = mode === "trader" ? p.subjectType === "Trader" : mode === "owner" ? p.isCooperativeOwner
    : p.isCooperativeOwner || hasFunction(p, mode === "orders" ? "SALES_ORDERS" : "PURCHASE_REQUESTS");
  if (!allowed) return <ManagePage title="Mua bán"><Empty icon="zi-lock" title="Bạn chưa có quyền dùng chức năng này" /></ManagePage>;
  // Fragment, không bọc div: thẻ bọc làm trang mất chiều cao nên thanh "Quay lại" và nút chân màn hình không dính được.
  return <Fragment key={session.accountId}>{children}</Fragment>;
}
