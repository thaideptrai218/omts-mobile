import { useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { raftProgress } from "@/features/farming/services/cultivationService";
import { percentText } from "@/features/farming/utils/lanePercents";
import { laneLabel } from "@/features/farming/utils/laneText";
import { useLoad } from "@/hooks/useLoad";
import { date, num } from "@/utils/format";

/** Các luống của bè hôm nay: trạng thái, phần trăm đã thả và đã thu. Bấm vào luống để báo hỏng, sửa, ngừng dùng hay chỉnh tiến độ. */
export default function RaftLanesPage() {
  const { raftId = "" } = useParams();
  const navigate = useNavigate();
  const loaded = useLoad(() => raftProgress(raftId), [raftId]);

  return (
    <ManagePage title={loaded.data ? `Luống bè ${loaded.data.raftCode}` : "Luống của bè"}>
      <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>{(raft) => <>
        <Facts items={[
          ["Chu kỳ", raft.cycle ? `Từ ${date(raft.cycle.startDate)}` : "Bè chưa có chu kỳ đang nuôi"],
          ["Số luống", num(raft.lanes.length, "luống")],
          ["Chưa thả giống", raft.cycle && raft.notSeededLanes.length ? `Luống ${raft.notSeededLanes.join(", ")}` : null],
          ["Đang hỏng", raft.lanes.filter((l) => l.isDamaged && !l.isOutOfService).map((l) => l.laneNumber).join(", ")],
        ]} />
        <Section title="Chọn luống">
          {raft.lanes.length ? <Rows>{raft.lanes.map((lane) => <Row key={lane.id} title={`Luống ${lane.laneNumber}`}
            meta={raft.cycle ? `Đã thả ${percentText(lane.seededPercent)}%${lane.harvestedPercent !== null ? ` · đã thu ${percentText(lane.harvestedPercent)}%` : ""}` : undefined}
            badge={<Badge {...laneLabel(lane)} />} onClick={() => navigate(`/manage/rafts/${raftId}/lanes/${lane.laneNumber}`)} />)}</Rows>
            : <Empty title="Bè chưa có luống nào" />}
        </Section>
      </>}</Loadable>
    </ManagePage>
  );
}
