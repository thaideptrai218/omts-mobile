import type { NurseryBatch } from "@/features/farming/models/Nursery";
import { useState } from "react";
import { Button, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { PhotoGrid } from "@/components/PhotoGrid/PhotoGrid";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { RecordHistory } from "@/features/farming/components/RecordHistory/RecordHistory";
import { cancelNursery, closeNursery, correctSurvivors, getNurseryBatch } from "@/features/farming/services/nurseryService";
import { lossText, NURSERY_LIMITS, NURSERY_STATUS, nurseryStatus, pieces, survivorsError } from "@/features/farming/utils/nurseryText";
import { workDayPlans } from "@/features/workforce/services/workDayPlanService";
import { isOpenPlan, shiftDay, workPlansPath } from "@/features/workforce/utils/workPlanText";
import { useAction } from "@/hooks/useAction";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { date, num, todayIso } from "@/utils/format";

type Ask = "cancel" | "close" | "survivors";

const SAVED: Record<Ask, string> = { cancel: "Đã xóa đợt ươm, số mảnh đã trả lại kho.", close: "Đã đóng đợt ươm.", survivors: "Đã sửa số sống sót." };

/** Chi tiết một đợt ươm (NURSERY-02 đến 05): số mảnh, lô giống, ảnh, chu kỳ đã lấy giống, và các thao tác được phép. */
export default function NurseryBatchPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const can = useBusinessPermission();
  const loaded = useLoad(() => getNurseryBatch(id), [id]);
  const { busy, run } = useAction();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [survivors, setSurvivors] = useState("");
  const [survivorsProblem, setSurvivorsProblem] = useState("");
  const batch = loaded.data;

  /** Hoàn tất ươm ghi từ kế hoạch Hoàn tất ươm của đợt này: có sẵn thì mở kế hoạch, chưa có thì mở form tạo, điền sẵn vùng và đợt ươm. */
  const complete = async (b: NurseryBatch) => {
    const today = todayIso();
    const plans = await run(() => workDayPlans(shiftDay(today, -30), shiftDay(today, 30)));
    if (!plans) return;
    const plan = plans.find((p) => p.kind === "Nursery" && p.nurseryAction === "Complete" && p.nurseryBatch?.id === b.id && isOpenPlan(p));
    navigate(plan ? workPlansPath(plan.workDate, plan.id) : `/manage/work-plans?create=Nursery&action=Complete&zone=${b.zoneId}&batch=${b.id}`);
  };

  const withReason = async (reason: string): Promise<boolean> => {
    if (!batch || !ask) return false;
    if (ask === "survivors") {
      const problem = survivorsError(batch, survivors);
      setSurvivorsProblem(problem);
      if (problem) return false;
    }
    const saved = await run(
      () => (ask === "cancel" ? cancelNursery(batch, reason) : ask === "close" ? closeNursery(batch, reason) : correctSurvivors(batch, survivors, reason)),
      SAVED[ask],
    );
    if (saved) loaded.setData(saved);
    return !!saved;
  };

  return (
    <ManagePage title={batch ? `Đợt ươm ${batch.code}` : "Đợt ươm"}>
      <Loadable data={batch} error={loaded.error} reload={() => void loaded.reload()}>{(b) => {
        const ready = b.statusId === NURSERY_STATUS.completed && (b.remaining ?? 0) > 0;
        return <>
          <div className="card form">
            <Badge {...nurseryStatus(b)} />
            <p className="form__intro">{b.zoneName} · bắt đầu {date(b.startDate)} · đã ươm {num(b.daysNursing, "ngày")}</p>
          </div>
          <Section title="Số mảnh">
            <Facts items={[
              ["Vào ươm", pieces(b.quantityIn)],
              ["Sống sót (ước tính)", b.survivors === null ? null : pieces(b.survivors)],
              ["Hao hụt (ước tính)", lossText(b.lossPieces, b.lossPercent)],
              ["Đã thả xuống bè", b.seeded === null ? null : pieces(b.seeded)],
              ["Còn lại để thả", b.remaining === null ? null : pieces(b.remaining)],
              ["Ghi hao hụt khi đóng", b.closeLossPieces ? pieces(b.closeLossPieces) : null],
            ]} />
          </Section>
          <Section title="Lô giống và ghi nhận">
            <Facts items={[
              ["Lô giống", b.seedLot.code],
              ["Tên giống", b.seedLot.itemName],
              ["Loại hàu", b.productName],
              ["Nhà cung cấp", b.seedLot.supplierName],
              ["Còn trong kho (chưa ươm)", num(b.seedLotOnHand, b.seedLot.unit ?? "mảnh")],
              ["Phiếu nhập", b.seedLot.receiptCode],
              ["Phiếu xuất dùng", b.issueCode],
              ["Kế hoạch ngày làm", b.workDayPlanCode],
              ["Người phụ trách", b.responsibleName],
              ["Người ươm", b.crew?.map((m) => m.name).join(", ")],
              ["Người ghi nhận", b.recordedByName],
              ["Ngày hoàn tất", b.completedOn ? date(b.completedOn) : null],
              ["Ngày đóng", b.closedOn ? date(b.closedOn) : null],
              ["Lý do đóng", b.closeReason],
              ["Lý do xóa", b.cancelReason],
              ["Ghi chú", b.note],
            ]} />
          </Section>
          {!!b.usage?.length && <Section title="Đã thả xuống bè">
            <Rows>{b.usage.map((u) => <Row key={u.cycleId} title={`Bè ${u.raftCode}`} meta={`Lần thả gần nhất ${date(u.lastSeedingOn)}`} value={pieces(u.seeded)}
              onClick={() => navigate(`/manage/cycles/${u.cycleId}/seeding`)} />)}</Rows>
          </Section>}
          {b.startPhotos.length > 0 && <Section title="Ảnh bắt đầu ươm"><PhotoGrid photos={b.startPhotos} alt="Ảnh bắt đầu ươm" /></Section>}
          {b.completionPhotos.length > 0 && <Section title="Ảnh hoàn tất ươm"><PhotoGrid photos={b.completionPhotos} alt="Ảnh hoàn tất ươm" /></Section>}
          <div className="button-stack">
            {b.canComplete && <Button fullWidth size="large" disabled={busy} loading={busy} onClick={() => void complete(b)}>Hoàn tất ươm</Button>}
            {ready && can("WORK_ASSIGNMENTS", "Create", b.zoneId) && <Button fullWidth size="large" disabled={busy}
              onClick={() => navigate(`/manage/work-plans?create=Seeding&zone=${b.zoneId}&batch=${b.id}`)}>Thả giống từ đợt này</Button>}
            {b.canEdit && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => navigate(`/manage/nursery/${b.id}/edit`)}>Sửa đợt ươm</Button>}
            {b.canCorrectSurvivors && <Button fullWidth size="large" variant="secondary" disabled={busy}
              onClick={() => { setSurvivors(num(b.survivors ?? 0)); setSurvivorsProblem(""); setAsk("survivors"); }}>Sửa số sống sót</Button>}
            {b.canClose && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setAsk("close")}>Đóng đợt ươm</Button>}
            <RecordHistory kind="nursery-batches" id={b.id} />
            {b.canEdit && <Button fullWidth size="large" variant="tertiary" type="danger" disabled={busy} onClick={() => setAsk("cancel")}>Xóa đợt ươm</Button>}
          </div>
          <ReasonSheet visible={ask !== null} busy={busy} required={ask !== "close"} danger={ask !== "survivors"} maxLength={NURSERY_LIMITS.reason}
            title={ask === "cancel" ? `Xóa đợt ươm ${b.code}?` : ask === "close" ? `Đóng đợt ươm ${b.code}?` : "Sửa số sống sót"}
            intro={ask === "cancel" ? `${pieces(b.quantityIn)} được trả lại lô giống ${b.seedLot.code} trong kho. Đợt ươm vẫn lưu trong lịch sử là "Đã hủy".`
              : ask === "close" ? `${pieces(b.remaining)} còn lại sẽ ghi là hao hụt (ước tính). Đợt ươm kết thúc và không thả thêm được.`
                : "Số sống sót là ước tính bằng mắt. Ghi lý do sửa để người khác hiểu vì sao số đổi."}
            confirmText={ask === "cancel" ? "Xóa đợt ươm" : ask === "close" ? "Đóng đợt ươm" : "Lưu số sống sót"} onClose={() => setAsk(null)} onConfirm={withReason}>
            {ask === "survivors" && <>
              <NumberInput label="Số mảnh sống sót" decimal value={survivors} onChange={(v) => { setSurvivors(v); setSurvivorsProblem(""); }} disabled={busy}
                helperText={`Từ ${pieces(b.seeded ?? 0)} đến ${pieces(b.quantityIn)}`} />
              <FormError text={survivorsProblem} />
            </>}
          </ReasonSheet>
        </>;
      }}</Loadable>
    </ManagePage>
  );
}
