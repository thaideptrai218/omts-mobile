import type { SalesReturnPreview } from "@/features/sales/models/SalesReturn";
import type { ReactNode } from "react";

import { Facts } from "@/components/Facts/Facts";
import { money } from "@/utils/format";

/** Cùng đọc phần tiền từ preview. BF-05.1 để Kế toán xử lý khoản HTX nợ lại sau khi nhận hàng qua khiếu nại. */
export function SalesReturnMoney({ preview, context, deferred = false }: {
  preview: SalesReturnPreview;
  context: [string, ReactNode][];
  deferred?: boolean;
}) {
  return (
    <>
      <Facts items={[
        ...context,
        ["Hóa đơn", preview.invoiceCode],
        ["Giá trị trả hàng", money(preview.value)],
        ["Nợ hiện tại", !deferred && preview.customerDebt != null ? money(preview.customerDebt) : null],
        ["Trừ vào công nợ", preview.debtPart != null ? money(preview.debtPart) : null],
        [deferred ? "HTX nợ lại thương lái" : "Cần trả lại khách", preview.refundPart ? money(preview.refundPart) : null],
        ["Nợ sau phiếu trả", !deferred && preview.debtAfter != null ? money(preview.debtAfter) : null],
        ["HTX còn nợ lại khách", !deferred && preview.owedBackAfter > 0 ? money(preview.owedBackAfter) : null],
      ]} />
      {deferred && !!preview.refundPart && (
        <p className="form__hint">
          Công nợ không trừ hết giá trị trả hàng. Phần {money(preview.refundPart)} là tiền HTX nợ lại thương lái; Kế toán sẽ trả lại bằng tiền mặt hoặc chuyển khoản,
          hoặc để trừ vào đơn sau.
        </p>
      )}
    </>
  );
}
