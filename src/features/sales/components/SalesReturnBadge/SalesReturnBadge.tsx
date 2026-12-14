import { Badge } from "@/components/Badge/Badge";
import { SALES_RETURN_STATUS } from "@/features/sales/utils/salesReturn";

export function SalesReturnBadge({ statusId }: { statusId: number }) {
  if (statusId === SALES_RETURN_STATUS.recorded) return <Badge text="Đã ghi nhận" tone="success" />;
  return <Badge text={statusId === SALES_RETURN_STATUS.cancelled ? "Đã hủy" : "Chưa rõ"} tone="neutral" />;
}
