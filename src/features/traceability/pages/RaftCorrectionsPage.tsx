import { useNavigate, useParams } from "zmp-ui";

import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { correctionCycles } from "@/features/traceability/services/traceCorrectionService";
import { useLoad } from "@/hooks/useLoad";
import { date } from "@/utils/format";

/** Sửa dữ liệu truy xuất (TRACE-03.0 bước 1): chọn chu kỳ của bè. */
export default function RaftCorrectionsPage() {
  const { raftId = "" } = useParams();
  const navigate = useNavigate();
  const loaded = useLoad(() => correctionCycles(raftId), [raftId]);
  return <ManagePage title={loaded.data ? `Sửa truy xuất bè ${loaded.data.raftCode}` : "Sửa dữ liệu truy xuất"}>
    <p className="form__intro">Dùng khi dữ liệu của lô đã thu hoạch hoặc chu kỳ đã đóng bị ghi sai. Chọn chu kỳ cần sửa.</p>
    <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>
      {({ cycles }) => cycles.length
        ? <Rows>{cycles.map((c) => <Row key={c.id} title={`Chu kỳ từ ${date(c.startDate)}`} meta={c.closeDate ? `Đã đóng ${date(c.closeDate)}` : "Đang mở"} onClick={() => navigate(`/manage/cycles/${c.id}/trace-corrections`)} />)}</Rows>
        : <Empty title="Bè chưa có chu kỳ nuôi nào" />}
    </Loadable>
  </ManagePage>;
}
