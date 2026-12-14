import type { TraceCorrectionKind } from "@/features/traceability/models/TraceCorrection";
import { useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { logMeta } from "@/features/farming/utils/cultivationLogText";
import { correctionRecords } from "@/features/traceability/services/traceCorrectionService";
import { ORIGIN_STATE } from "@/features/traceability/utils/lotTraceText";
import { useLoad } from "@/hooks/useLoad";
import { date, num } from "@/utils/format";

/** Các bản ghi của một chu kỳ chỉ còn sửa được ở đây (TRACE-03.0 bước 3): phiên thả giống, nhật ký nuôi, lô thu hoạch. */
export default function CycleCorrectionsPage() {
  const { cycleId = "" } = useParams();
  const navigate = useNavigate();
  const loaded = useLoad(() => correctionRecords(cycleId), [cycleId]);
  const open = (kind: TraceCorrectionKind, id: string) => navigate(`/manage/cycles/${cycleId}/trace-corrections/${kind}/${id}`);
  return <ManagePage title={loaded.data ? `Sửa truy xuất bè ${loaded.data.raftCode}` : "Sửa dữ liệu truy xuất"}>
    <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>
      {(data) => {
        const empty = !data.seedingRecords.length && !data.cultivationLogs.length && !data.harvestLots.length;
        return <>
          <p className="form__intro">Chu kỳ từ {date(data.startDate)}{data.closeDate ? ` đến ${date(data.closeDate)}` : ", đang mở"}. {data.needsOwnerApproval ? "Chủ HTX phải đồng ý trước khi lưu." : "Bấm vào bản ghi cần sửa."}</p>
          {empty && <Empty title="Không có bản ghi nào cần sửa ở đây" text="Bản ghi của chu kỳ đang mở thì sửa ngay ở màn Thả giống, Nhật ký nuôi hoặc Lô thu hoạch." />}
          {data.seedingRecords.length > 0 && <Section title="Phiên thả giống">
            <Rows>{data.seedingRecords.map((r) => <Row key={r.id} title={`${date(r.seedingDate)} · luống ${r.laneNumbers.join(", ")}`}
              meta={[`Lô giống ${r.seedLot.code}`, r.lotCodes.length ? `lô thu ${r.lotCodes.join(", ")}` : null].filter(Boolean).join(" · ")} value={num(r.quantity, r.seedLot.unit)} onClick={() => open("seeding", r.id)} />)}</Rows>
          </Section>}
          {data.harvestLots.length > 0 && <Section title="Lô thu hoạch">
            <Rows>{data.harvestLots.map((r) => <Row key={r.id} title={`Lô ${r.lotCode}`} meta={`Thu ${date(r.harvestDate)} · luống ${r.laneNumbers.join(", ")} · ${num(r.cageCount, "lồng")}`}
              badge={<Badge {...ORIGIN_STATE[r.originState]} />} onClick={() => open("lot", r.id)} />)}</Rows>
          </Section>}
          {data.cultivationLogs.length > 0 && <Section title="Nhật ký nuôi">
            <Rows>{data.cultivationLogs.map((r) => <Row key={r.id} title={date(r.visitDate)} meta={logMeta(r)} value={num(r.photos.length, "ảnh")} onClick={() => open("log", r.id)} />)}</Rows>
          </Section>}
        </>;
      }}
    </Loadable>
  </ManagePage>;
}
