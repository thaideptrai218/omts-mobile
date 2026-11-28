import type { MyPurchaseShift, RespondPurchaseShift } from "@/features/sales/models/PurchaseStaffing";
import { api } from "@/services/httpClient";

export const myPurchaseShifts = (from: string, to: string) =>
  api<MyPurchaseShift[]>(`/api/me/purchase-shifts?from=${from}&to=${to}`);
export const respondPurchaseShift = (row: MyPurchaseShift, body: RespondPurchaseShift) =>
  api<MyPurchaseShift>(`/api/me/purchase-shifts/${row.id}/response`, { method: "POST", body: { ...body, rowVersion: row.rowVersion } });
