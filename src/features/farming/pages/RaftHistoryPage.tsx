import type { CycleListItem } from "@/features/farming/models/Cycle";
import type { HarvestLotItem } from "@/features/farming/models/HarvestLot";
import type { SeedingRecordView } from "@/features/farming/models/Seeding";
import { useAtomValue } from "jotai";
import { useCallback, useState } from "react";
import { Select, useLocation, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { DateRange } from "@/components/DateRange/DateRange";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { raftCycles, seedingList } from "@/features/farming/services/cultivationService";
import { getRaft } from "@/features/farming/services/farmService";
import { listHarvestLots } from "@/features/farming/services/harvestLotService";
import { lotMeta, lotValue } from "@/features/farming/utils/harvestLotText";
import type { Days } from "@/features/farming/utils/raftHistory";
import { harvestWindow, inDays } from "@/features/farming/utils/raftHistory";
import { recordLanesText } from "@/features/farming/utils/seedingLanes";
import { lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { useLoad } from "@/hooks/useLoad";
import { usePaged } from "@/hooks/usePaged";
import { date, num } from "@/utils/format";
import { hasPermissionAction } from "@/utils/permissionAction";

type Kind = "seeding" | "harvest";
const ANY = "all";
const cycleTitle = (c: CycleListItem) => `Từ ${date(c.startDate)}${c.closeDate ? ` đến ${date(c.closeDate)}` : ", đang nuôi"}`;

/** Mọi phiên thả giống và lô thu hoạch của một bè qua các chu kỳ, chỉ để xem; bấm một dòng để mở phiên hoặc lô đó. */
export default function RaftHistoryPage() {
  const { raftId = "" } = useParams();
  const query = new URLSearchParams(useLocation().search);
  const zone = query.get("zone");
  const permissions = useAtomValue(permissionsAtom);
  const seesCycles = hasPermissionAction(permissions, "CULTIVATION_CYCLES", "View", zone);
  const seesHarvests = hasPermissionAction(permissions, "HARVESTS", "View", zone);
  const base = useLoad(async () => {
    if (!seesCycles) return null;
    const raft = await getRaft(raftId);
    const cycles = await raftCycles(raftId);
    return { raft, cycles };
  }, [raftId, seesCycles]);
  const loaded = seesCycles && base.data?.raft.id === raftId ? base.data : null;
  const kinds: [Kind, string][] = [];
  if (loaded) kinds.push(["seeding", "Thả giống"]);
  if (loaded ? hasPermissionAction(permissions, "HARVESTS", "View", loaded.raft.zone.id) : seesHarvests) kinds.push(["harvest", "Thu hoạch"]);

  const loadingCycles = seesCycles && !loaded && (!base.error || !seesHarvests);
  return <ManagePage title={loaded?.raft.code ? `Lịch sử bè ${loaded.raft.code}` : "Lịch sử bè"}>
    {!permissions ? <PermissionsPending />
      : loadingCycles ? <Loadable data={null} error={base.error} reload={() => void base.reload()}>{() => null}</Loadable>
        : kinds.length ? <History key={`${raftId}:${kinds.map(([kind]) => kind).join(",")}`} raftId={raftId} cycles={loaded?.cycles} kinds={kinds} />
          : <Empty title="Không có quyền xem" text="Bạn chưa được phân quyền xem thả giống hay thu hoạch của bè này." />}
  </ManagePage>;
}

function History({ raftId, cycles, kinds }: { raftId: string; cycles?: CycleListItem[]; kinds: [Kind, string][] }) {
  const query = new URLSearchParams(useLocation().search);
  const asked = query.get("cycle");
  const requested = kinds.find(([kind]) => kind === query.get("tab"));
  const [kind, setKind] = useState<Kind>(requested?.[0] ?? kinds[0][0]);
  const [cycleId, setCycleId] = useState(asked && cycles?.some(c => c.id === asked) ? asked : ANY);
  const [days, setDays] = useState<Days>({ from: "", to: "" });
  const cycle = cycles?.find(c => c.id === cycleId);

  return <>
    <div className="card form">
      {cycles && <Select label="Chu kỳ nuôi" value={cycleId} closeOnSelect onChange={v => setCycleId(String(v))}>
        <Select.Option value={ANY} title="Tất cả chu kỳ" />
        {cycles.map(c => <Select.Option key={c.id} value={c.id} title={cycleTitle(c)} />)}
      </Select>}
      <DateRange from={days.from} to={days.to} onChange={(from, to) => setDays({ from, to })} />
    </div>
    {kinds.length > 1 && <Chips options={kinds} value={kind} onChange={setKind} />}
    {kind === "seeding"
      ? <SeedingHistory cycles={cycle ? [cycle] : cycles ?? []} days={days} />
      : <HarvestHistory key={`${cycleId}|${days.from}|${days.to}`} raftId={raftId} cycle={cycle} days={days} />}
  </>;
}

/** Phiên thả giống của từng chu kỳ đọc riêng; chu kỳ không đọc được thì báo tên, các chu kỳ khác vẫn hiện. */
function SeedingHistory({ cycles, days }: { cycles: CycleListItem[]; days: Days }) {
  const navigate = useNavigate();
  const loaded = useLoad(async () => {
    const answers = await Promise.allSettled(cycles.map(c => seedingList(c.id)));
    const failed = cycles.filter((_, i) => answers[i].status === "rejected");
    const refused = answers.find(a => a.status === "rejected");
    if (refused?.status === "rejected" && failed.length === cycles.length) throw refused.reason;
    const records: SeedingRecordView[] = answers.flatMap(a => (a.status === "fulfilled" ? a.value.records : []));
    return { failed, records: records.sort((a, b) => b.seedingDate.localeCompare(a.seedingDate) || b.recordedAt.localeCompare(a.recordedAt)) };
  }, [cycles.map(c => c.id).join(",")]);

  return <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>{({ failed, records }) => {
    const shown = records.filter(r => inDays(r.seedingDate, days));
    return <>
      {failed.length > 0 && <p className="form__hint" role="alert">Không tải được phiên thả giống của các chu kỳ: {failed.map(c => cycleTitle(c).toLowerCase()).join("; ")}.</p>}
      {shown.length
        ? <Rows>{shown.map(r => <Row key={r.id}
          title={`${date(r.seedingDate)} · ${r.nurseryCode ? `đợt ươm ${r.nurseryCode}` : `lô ${r.seedLot.code}`}`}
          meta={`${recordLanesText(r)}${r.recordedByName ? ` · ${r.recordedByName} ghi` : ""}`}
          value={num(r.quantity, r.nurseryBatchId ? "mảnh" : r.seedLot.unit)}
          onClick={() => navigate(`/manage/cycles/${r.cycleId}/seeding`)} />)}</Rows>
        : <Empty title="Chưa có lần thả giống nào" text={records.length ? "Không có lần nào trong khoảng ngày đã chọn." : "Các lần thả giống của bè sẽ hiện ở đây."} />}
    </>;
  }}</Loadable>;
}

/** Lô thu hoạch của bè, mới thu trước. Mỗi lúc bè chỉ có một chu kỳ nên khoảng ngày của chu kỳ chứa đúng các lô của nó. */
function HarvestHistory({ raftId, cycle, days }: { raftId: string; cycle?: CycleListItem; days: Days }) {
  const navigate = useNavigate();
  const { from, to, empty } = harvestWindow(days, cycle);
  const list = usePaged<HarvestLotItem>(useCallback(
    (page) => (empty ? Promise.resolve({ items: [], total: 0, page, pageSize: 20 }) : listHarvestLots({ filter: "all", zoneId: "", raftId, search: "", from, to }, page)),
    [raftId, from, to, empty],
  ));

  return <PagedList list={list} unit="lô" emptyIcon="zi-inbox" emptyTitle="Chưa có lô thu hoạch nào" emptyText="Các lô thu hoạch của bè sẽ hiện ở đây.">
    {(lot) => <Row key={lot.id} title={lot.lotCode} meta={lotMeta(lot)} value={lotValue(lot)} badge={<Badge {...lotStatusLabel(lot.statusId, lot.status)} />}
      onClick={() => navigate(`/manage/harvest-lots/${lot.id}`)} />}
  </PagedList>;
}
