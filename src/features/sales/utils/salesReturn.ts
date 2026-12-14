import type { MyPermissions } from "@/features/auth/models/Permissions";
import type { SalesInvoice } from "@/features/sales/models/SalesInvoice";
import type { CancelSalesReturn, CreateSalesReturn, SalesReturnOutcome, SalesReturnPreview, SalesReturnRefund, SalesReturnRefundMethod, ThrownAwayLotQuestion } from "@/features/sales/models/SalesReturn";

import { CLAIM_STATUS } from "@/features/claims/utils/claimText";
import { isApiError } from "@/services/errors";

export const SALES_RETURN_STATUS = { recorded: 4101, cancelled: 4102 } as const;
export const SALES_RETURN_LIMITS = { reason: 1000, bankReference: 100 } as const;

/** Chủ HTX có mọi quyền theo backend. Các tài khoản còn lại phải có đúng thao tác trong quyền hiệu lực. */
export function hasSalesReturnPermission(permissions: MyPermissions | null, action: "View" | "Create", zoneId?: string): boolean {
  return !!permissions && (permissions.isCooperativeOwner || permissions.functions.some((entry) =>
    entry.function === "SALES_RETURNS" && entry.actions.includes(action) && (zoneId === undefined || entry.allZones || entry.zoneIds.includes(zoneId))));
}

export const invoiceAllowsSalesReturn = (permissions: MyPermissions | null, invoice: Pick<SalesInvoice, "allowedActions">) =>
  hasSalesReturnPermission(permissions, "Create") && invoice.allowedActions?.includes("CreateReturn") === true;

/** CLAIM-03: tất cả dòng của hóa đơn đều được trả, theo lựa chọn từng dòng hoặc mặc định của máy chủ. */
export function salesReturnLines(preview: SalesReturnPreview, outcomes: Readonly<Record<string, SalesReturnOutcome>>): CreateSalesReturn["lines"] {
  return preview.lines.map((line) => ({ invoiceLineId: line.invoiceLineId, outcome: outcomes[line.invoiceLineId] ?? preview.defaultOutcome }));
}

/** Khi lập từ hóa đơn, gắn với khiếu nại đã thống nhất trả hàng nếu chỉ có đúng một phiếu như vậy. */
export function salesReturnClaim(preview: SalesReturnPreview) {
  const eligible = preview.qualityClaims?.filter((claim) => claim.statusId === CLAIM_STATUS.accepted && claim.offer === "ReturnAllGoods");
  return eligible?.length === 1 ? eligible[0] : undefined;
}

export function salesReturnRefund(refundPart: number | null, method: SalesReturnRefundMethod | "", bankReference: string): SalesReturnRefund | undefined {
  if (!refundPart || refundPart <= 0 || !method) return undefined;
  const reference = bankReference.trim();
  return method === "OtherTransfer" && reference ? { method, bankReference: reference } : { method };
}

/** MSG-HARVEST-02: máy chủ hỏi lần lượt các lô bỏ hàu mà vẫn đang bán. */
export function thrownAwayLotQuestion(error: unknown): ThrownAwayLotQuestion | null {
  if (!isApiError(error) || error.status !== 409) return null;
  const d = error.details;
  if (d.confirmationField !== "thrownAwayLots" || typeof d.harvestLotId !== "string") return null;
  return {
    harvestLotId: d.harvestLotId,
    lotCode: typeof d.lotCode === "string" ? d.lotCode : "",
    discardedKg: Number(d.discardedKg ?? 0),
    remainingKg: Number(d.remainingKg ?? 0),
  };
}

/** CLAIM-03.3: mẫu gửi lại sau khi Chủ HTX xác nhận cảnh báo tồn âm. Giữ nguyên lý do và phiên bản. */
export function confirmNegativeRemainingRequest(error: unknown, body: CancelSalesReturn): CancelSalesReturn | null {
  if (body.confirmNegativeRemaining || !isApiError(error, "MSG-CLAIM-06") || error.status !== 409) return null;
  return { ...body, confirmNegativeRemaining: true };
}

/** MSG61 là mã tương thích của MSG-GEN-09. Cả hai mã đều có thể đến từ máy chủ. */
export const returnNeedsReload = (error: unknown) =>
  isApiError(error) && error.status === 409 && ["MSG06", "MSG61", "MSG-GEN-09"].includes(error.code);
