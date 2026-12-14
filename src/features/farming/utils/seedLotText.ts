import type { SeedLot, SeedLotEvent, SeedLotFilter, SeedLotItem, SeedLotState } from "@/features/farming/models/SeedLot";
import type { Label } from "@/models/UI";
import { date, num } from "@/utils/format";

export const SEED_LOT_FILTERS: [SeedLotFilter, string][] = [["all", "Tất cả"], ["left", "Còn giống"], ["done", "Đã hết"]];

const STATE: Record<SeedLotState, Label> = {
  Unused: { text: "Chưa dùng", tone: "neutral" },
  Nursing: { text: "Đang ươm", tone: "warning" },
  PartlySeeded: { text: "Đang thả dở", tone: "warning" },
  FullySeeded: { text: "Đã thả hết", tone: "success" },
  FullyReturned: { text: "Đã trả hết", tone: "neutral" },
  FullyLost: { text: "Hao hụt hết", tone: "danger" },
  UsedUp: { text: "Đã dùng hết", tone: "neutral" },
};

export const seedLotLabel = (state: SeedLotState): Label => STATE[state] ?? { text: "Trạng thái khác", tone: "neutral" };

/** "Giống hàu sữa · HTX A · nhập 01/12/2026". */
export const seedLotMeta = (lot: SeedLotItem) => [lot.item.name, lot.supplier.name, `nhập ${date(lot.receivedAt)}`].filter(Boolean).join(" · ");

/** Còn lại của lô, cả trong kho và trong khu ươm. */
export const seedLotLeft = (lot: SeedLotItem) => `còn ${num(lot.remainingQty, lot.unitName)}`;

/** Số kg, ghi rõ khi là số ước tính. */
export const seedLotKg = (lot: Pick<SeedLotItem, "figuresEstimated">, kg: number) => (kg > 0 ? `${num(kg, "kg")}${lot.figuresEstimated ? " (ước tính)" : ""}` : null);

/** Lô đem ươm được: chưa dùng hoặc mới thả một phần, và kho còn giống. */
export const canNurse = (lot: Pick<SeedLotItem, "state" | "availableQty">) => (lot.state === "Unused" || lot.state === "PartlySeeded") && lot.availableQty > 0;

const ISSUE: Record<string, string> = { Use: "Xuất dùng", Disposal: "Xuất hủy" };

/** Giờ của một việc; ngày không kèm giờ tính từ đầu ngày theo giờ HTX. */
const timeOf = (at: string) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(at) ? `${at}T00:00:00+07:00` : at).getTime();

/** Lịch sử của lô: nhập, ươm, thả, trả nhà cung cấp, xuất kho; mới nhất trước. */
export function seedLotEvents(lot: SeedLot): SeedLotEvent[] {
  const qty = (n: number) => num(n, lot.unitName);
  const events: SeedLotEvent[] = [
    { key: `receipt-${lot.receiptId}`, at: lot.receivedAt, title: "Nhập lô giống", detail: `Phiếu ${lot.receiptCode}: ${qty(lot.receivedQty)}`, to: `/manage/purchases/${lot.receiptId}` },
    ...lot.nurseryBatches.map((b) => ({ key: `nursery-${b.id}`, at: b.startDate, title: "Bắt đầu ươm", detail: `Đợt ${b.code}: ${qty(b.quantityIn)}${b.survivors !== null ? `, sống ${qty(b.survivors)}` : ""}`, to: `/manage/nursery/${b.id}` })),
    ...lot.seedings.map((s) => ({ key: `seeding-${s.id}`, at: s.seededAt, title: "Thả giống", detail: `Bè ${s.raftCode}, vùng ${s.zoneCode}: ${qty(s.quantity)}`, to: `/manage/cycles/${s.cycleId}` })),
    ...lot.returns.map((r) => ({ key: `return-${r.id}`, at: r.returnedAt, title: "Trả nhà cung cấp", detail: `Phiếu ${r.code}: ${qty(r.quantity)}` })),
    ...lot.issues.map((i) => ({ key: `issue-${i.id}`, at: i.issuedAt, title: ISSUE[i.kind] ?? "Xuất kho", detail: `Phiếu ${i.code}: ${qty(i.quantity)}` })),
  ];
  return events.sort((a, b) => timeOf(b.at) - timeOf(a.at));
}
