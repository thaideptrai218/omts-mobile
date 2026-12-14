import type { NurserySeedLot } from "@/features/farming/models/Nursery";
import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";

/** NURSERY-01: kế hoạch cũ chưa khóa nguồn giống vẫn cho chọn lô khi ghi đợt ươm. */
export function matchesNurseryStartPlan(
  plan: Pick<WorkDayPlan, "kind" | "nurseryAction" | "nurseryBatch" | "sourceSeedLot">, seedLotId: string | null,
): boolean {
  const starting = plan.kind === "Nursery" && (plan.nurseryAction ? plan.nurseryAction === "Start" : !plan.nurseryBatch);
  return starting && (!seedLotId || !plan.sourceSeedLot || plan.sourceSeedLot.id === seedLotId);
}

/** Nguồn trong kế hoạch đã chốt được ưu tiên. Với kế hoạch cũ, chỉ điền lô còn hàng. */
export function nurseryStartSeedLot(
  planLotId: string | undefined, seedLotId: string | null, lots: Pick<NurserySeedLot, "id" | "onHand">[],
): string {
  return planLotId ?? (lots.some(lot => lot.id === seedLotId && lot.onHand > 0) ? seedLotId ?? "" : "");
}
