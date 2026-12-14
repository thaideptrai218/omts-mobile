import type { OpenAttendanceEmployee } from "@/features/farming/models/Seeding";
import type { RaftHarvestLane, RaftHarvestLanes } from "@/features/farming/models/HarvestPlan";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { finishRaftHarvest } from "@/features/farming/services/harvestLotService";
import { raftHarvestLanes } from "@/features/farming/services/harvestPlanService";
import { finishRefusals, lanesToFinish, LOT_LIMITS, LOT_STATUS, refusalText } from "@/features/farming/utils/harvestLotText";
import { percentText } from "@/features/farming/utils/lanePercents";
import { openCrewNames, openCrewOf } from "@/features/farming/utils/openCrew";
import { lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { useAction } from "@/hooks/useAction";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { date, num } from "@/utils/format";

/** Trạng thái hôm nay của một luống, kèm phần đã thu. */
function laneText(lane: RaftHarvestLane): string {
  if (lane.isOutOfService || lane.state === "OutOfService") return "Ngừng dùng";
  if (lane.isDamaged) return "Đang hỏng";
  if (lane.state === "Harvested") return "Đã thu hết";
  if (lane.state === "BeingHarvested") return lane.harvestedPercent !== null ? `Đã thu ${percentText(lane.harvestedPercent)}%` : "Đang thu";
  return lane.state === "Growing" ? "Đang nuôi" : "Chưa thả giống";
}

/** Thu hoạch của một bè: tiến độ các luống, các lô đã thu trong chu kỳ và "Hoàn tất thu hoạch bè" khi không còn hàu để thu. */
export default function RaftHarvestPage() {
  const { raftId = "" } = useParams();
  const navigate = useNavigate();
  const can = useBusinessPermission();
  const owner = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const { openSnackbar } = useSnackbar();
  const { busy, run } = useAction();
  const loaded = useLoad(() => raftHarvestLanes(raftId), [raftId]);
  const [asking, setAsking] = useState(false);
  const [openCrew, setOpenCrew] = useState<OpenAttendanceEmployee[] | null>(null);
  const [error, setError] = useState("");

  const finish = async (raft: RaftHarvestLanes, approvalReason: string | null): Promise<boolean> => {
    setError("");
    const done = await run(async () => {
      try {
        return await finishRaftHarvest(raft.raftId, lanesToFinish(raft.lanes), approvalReason);
      } catch (e) {
        const refused = finishRefusals(e);
        const crew = openCrewOf(e);
        if (refused?.length) setError(`Chưa hoàn tất được, chưa luống nào thay đổi: ${refusalText(refused)}.`);
        else if (crew && owner) setOpenCrew(crew);
        else setError(errorText(e));
        return null;
      }
    });
    setAsking(false);
    if (!done) return false;
    openSnackbar({ text: `Đã hoàn tất thu hoạch bè ${raft.raftCode}.`, type: "success", duration: 4000 });
    void loaded.reload();
    return true;
  };

  return (
    <ManagePage title={loaded.data ? `Thu hoạch bè ${loaded.data.raftCode}` : "Thu hoạch của bè"}>
      <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>{(raft) => {
        const finishable = lanesToFinish(raft.lanes);
        const lots = raft.lots ?? [];
        return <>
          <Facts items={[
            ["Chu kỳ", raft.cycle ? `Từ ${date(raft.cycle.startDate)}` : "Bè chưa có chu kỳ đang nuôi"],
            ["Đã thu", lots.length ? `${num(raft.harvestedCages ?? 0, "lồng")} trong ${num(lots.length, "lô")}` : "Chưa thu"],
            ["Số kg đã thu", raft.harvestedKg ? num(raft.harvestedKg, "kg") : null],
            ["Kế hoạch của chu kỳ", raft.targetYieldKg ? num(raft.targetYieldKg, "kg") : null],
          ]} />
          <Section title="Luống của bè">
            {raft.lanes.length
              ? <Rows>{raft.lanes.map((l) => <Row key={l.id} title={`Luống ${l.laneNumber}`} value={laneText(l)} />)}</Rows>
              : <Empty title="Bè chưa có luống nào" />}
          </Section>
          <Section title="Các lô đã thu">
            {lots.length
              ? <Rows>{lots.map((lot) => <Row key={lot.id} title={lot.lotCode} meta={`Thu ${date(lot.harvestDate)} · ${num(lot.cageCount, "lồng")}`}
                value={lot.statusId === LOT_STATUS.awaitingWeighing ? undefined : `còn ${num(lot.remainingKg, "kg")}`}
                badge={<Badge {...lotStatusLabel(lot.statusId, lot.status)} />} onClick={() => navigate(`/manage/harvest-lots/${lot.id}`)} />)}</Rows>
              : <Empty title="Chưa có lô nào trong chu kỳ này" text="Lô được ghi khi thu hoạch theo kế hoạch thu hoạch." />}
          </Section>
          <div className="button-stack">
            <FormError text={error} />
            {finishable.length > 0 && raft.canRecordHarvest && (lots.length > 0
              ? <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => { setError(""); setAsking(true); }}>Hoàn tất thu hoạch bè</Button>
              : <p className="form__hint">Ghi nhận ít nhất một lô trước khi hoàn tất thu hoạch bè.</p>)}
            {can("HARVEST_PLANS", "View") && <Button fullWidth size="large" variant="secondary" onClick={() => navigate("/manage/harvest-plans")}>Kế hoạch thu hoạch</Button>}
          </div>
          <ConfirmSheet visible={asking} busy={busy} title={`Hoàn tất thu hoạch bè ${raft.raftCode}?`} confirmText="Đúng, hoàn tất"
            message={<p>Luống {finishable.join(", ")} được đánh dấu đã thu hết. Muốn hoàn tác phải sửa lô kèm lý do.</p>}
            onClose={() => setAsking(false)} onConfirm={() => void finish(raft, null)} />
          <ReasonSheet visible={openCrew !== null} busy={busy} required maxLength={LOT_LIMITS.reason} title="Vẫn hoàn tất thu hoạch?" confirmText="Hoàn tất thu hoạch"
            intro={`${openCrewNames(openCrew ?? [])} chưa chấm công ra. Chủ HTX vẫn hoàn tất được, kèm lý do.`}
            onClose={() => setOpenCrew(null)} onConfirm={(reason) => finish(raft, reason)} />
        </>;
      }}</Loadable>
    </ManagePage>
  );
}
