import type { CultivationLogDraft, CultivationLogView, LogType } from "@/features/farming/models/CultivationLog";
import type { HarvestLot, LotCorrection } from "@/features/farming/models/HarvestLot";
import type { SeedLotRef } from "@/features/farming/models/Seeding";
import type { SeedingCorrectionDraft, TraceCorrectionRecords, TraceSeedingItem } from "@/features/traceability/models/TraceCorrection";
import { useState } from "react";
import { Input, Select, useParams } from "zmp-ui";

import DateField from "@/components/DateField/DateField";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { PhotoField } from "@/components/PhotoField/PhotoField";
import { CULTIVATION_LIMITS, logDraftError, seedLots } from "@/features/farming/services/cultivationService";
import { getRaft } from "@/features/farming/services/farmService";
import { getHarvestLot } from "@/features/farming/services/harvestLotService";
import { LOG_TYPES } from "@/features/farming/utils/cultivationLogText";
import { canEditEstimate, correctionError, LOT_LIMITS, lotCorrection } from "@/features/farming/utils/harvestLotText";
import { CorrectionFlow } from "@/features/traceability/components/CorrectionFlow/CorrectionFlow";
import { LaneChoice } from "@/features/traceability/components/LaneChoice/LaneChoice";
import {
  correctionRecords, previewLogCorrection, previewLotCorrection, previewSeedingCorrection, saveLogCorrection, saveLotCorrection, saveSeedingCorrection,
} from "@/features/traceability/services/traceCorrectionService";
import { logChanges, lotPhotoChanges, seedingCorrectionDraft, seedingCorrectionError } from "@/features/traceability/utils/traceCorrection";
import { useLoad } from "@/hooks/useLoad";
import { absoluteUrl } from "@/services/httpClient";
import { date, dateTime, num } from "@/utils/format";

const LANE_IN_USE = 2001;

/** Sửa một bản ghi của dữ liệu truy xuất: phiên thả giống, nhật ký nuôi hoặc lô thu hoạch. */
export default function TraceCorrectionPage() {
  const { cycleId = "", kind = "", recordId = "" } = useParams();
  const loaded = useLoad(async () => {
    const records = await correctionRecords(cycleId);
    const [raft, lots, lot] = await Promise.all([
      // Bè không đọc được thì vẫn sửa được các luống bản ghi đang có.
      kind === "log" ? null : getRaft(records.raftId).catch(() => null),
      kind === "seeding" ? seedLots(records.raftId).then((list) => list.lots, () => []) : [],
      kind === "lot" && records.harvestLots.some((l) => l.id === recordId) ? getHarvestLot(recordId) : null,
    ]);
    return { records, lots, lot, raftLanes: (raft?.lanes ?? []).filter((l) => l.statusId === LANE_IN_USE).map((l) => l.laneNumber) };
  }, [cycleId, kind, recordId]);

  if (loaded.data) {
    const { records, lots, lot, raftLanes } = loaded.data;
    const seeding = kind === "seeding" ? records.seedingRecords.find((r) => r.id === recordId) : undefined;
    const log = kind === "log" ? records.cultivationLogs.find((r) => r.id === recordId) : undefined;
    if (seeding) return <SeedingCorrection item={seeding} records={records} lots={lots} raftLanes={raftLanes} />;
    if (log) return <LogCorrection log={log} records={records} />;
    if (lot) return <HarvestCorrection lot={lot} raftLanes={raftLanes} />;
  }
  return <ManagePage title="Sửa dữ liệu truy xuất">
    <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>
      {() => <Empty icon="zi-lock" title="Không sửa được bản ghi này" text="Bản ghi đã bị xóa, hoặc chu kỳ đang mở nên sửa ngay ở màn của bản ghi đó." />}
    </Loadable>
  </ManagePage>;
}

const mergeLanes = (own: readonly number[], raftLanes: readonly number[]) => [...new Set([...own, ...raftLanes])].sort((a, b) => a - b);

function SeedingCorrection({ item, records, lots, raftLanes }: { item: TraceSeedingItem; records: TraceCorrectionRecords; lots: SeedLotRef[]; raftLanes: number[] }) {
  const [draft, setDraft] = useState<SeedingCorrectionDraft>(() => seedingCorrectionDraft(item));
  const set = (patch: Partial<SeedingCorrectionDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const choices = lots.some((l) => l.id === item.seedLot.id) ? lots : [item.seedLot, ...lots];
  return <CorrectionFlow title="Sửa phiên thả giống" problem={() => seedingCorrectionError(draft)} reason={draft.reason} onReason={(reason) => set({ reason })} extraChanges={[]}
    preview={() => previewSeedingCorrection(item, draft)} save={(approved) => saveSeedingCorrection(item, draft, approved)}>
    <Facts items={[["Bè", records.raftCode], ["Chu kỳ từ", date(records.startDate)], ["Lô thu hoạch liên quan", item.lotCodes.join(", ")]]} />
    <div className="card form">
      <DateField label="Ngày thả giống" value={draft.seedingDate || null} onChange={(seedingDate) => set({ seedingDate })} />
      <Select label="Lô giống" value={draft.seedLotId} closeOnSelect onChange={(v) => set({ seedLotId: String(v) })}>
        {choices.map((l) => <Select.Option key={l.id} value={l.id} title={`${l.code} · ${l.itemName ?? "Giống"} · ${l.supplierName}`} />)}
      </Select>
      <NumberInput label={`Số lượng (${item.seedLot.unit})`} decimal value={draft.quantity} onChange={(quantity) => set({ quantity })} />
      <p className="form__intro">Luống đã thả</p>
      <LaneChoice lanes={mergeLanes(item.laneNumbers, raftLanes)} value={draft.lanes} onChange={(lanes) => set({ lanes })} />
    </div>
  </CorrectionFlow>;
}

function LogCorrection({ log, records }: { log: CultivationLogView; records: TraceCorrectionRecords }) {
  const [draft, setDraft] = useState<CultivationLogDraft>(() => ({
    visitDate: log.visitDate, logType: log.logType, notes: log.notes ?? "", keepPhotos: [...log.photos].sort((a, b) => a.sortOrder - b.sortOrder), newPhotos: [],
  }));
  const [reason, setReason] = useState("");
  const set = (patch: Partial<CultivationLogDraft>) => setDraft((d) => ({ ...d, ...patch }));
  return <CorrectionFlow title="Sửa nhật ký nuôi" problem={() => logDraftError(draft, records.startDate)} reason={reason} onReason={setReason} extraChanges={logChanges(log, draft)}
    preview={() => previewLogCorrection(log.id)} save={(approved) => saveLogCorrection(log.id, draft, reason, approved)}>
    <Facts items={[["Bè", records.raftCode], ["Người ghi", log.recordedByName], ["Ghi lúc", dateTime(log.recordedAt)]]} />
    <div className="card form">
      <DateField label="Ngày đi bè" value={draft.visitDate || null} onChange={(visitDate) => set({ visitDate })} />
      <Select label="Loại việc" value={draft.logType} closeOnSelect onChange={(v) => set({ logType: String(v) as LogType })}>
        {LOG_TYPES.map(([key, text]) => <Select.Option key={key} value={key} title={text} />)}
      </Select>
      <Input.TextArea label="Ghi chú (không bắt buộc)" value={draft.notes} maxLength={CULTIVATION_LIMITS.notes} showCount onChange={(e) => set({ notes: e.target.value })} />
      <PhotoField label="Ảnh bè." max={CULTIVATION_LIMITS.photos} photos={draft.newPhotos} onChange={(newPhotos) => set({ newPhotos })}
        kept={draft.keepPhotos.map((p) => ({ id: p.key, url: absoluteUrl(p.url) ?? p.url }))} onRemoveKept={(key) => set({ keepPhotos: draft.keepPhotos.filter((p) => p.key !== key) })} />
    </div>
  </CorrectionFlow>;
}

function HarvestCorrection({ lot, raftLanes }: { lot: HarvestLot; raftLanes: number[] }) {
  const [draft, setDraft] = useState<LotCorrection>(() => lotCorrection(lot));
  const [reason, setReason] = useState("");
  const set = (patch: Partial<LotCorrection>) => setDraft((d) => ({ ...d, ...patch }));
  return <CorrectionFlow title={`Sửa lô ${lot.lotCode}`} problem={() => correctionError(lot, draft)} reason={reason} onReason={setReason} extraChanges={lotPhotoChanges(draft)}
    preview={() => previewLotCorrection(lot, draft, reason)} save={(approved) => saveLotCorrection(lot, draft, reason, approved)}>
    <Facts items={[["Bè", lot.raftCode], ["Thu lúc", `${dateTime(lot.harvestedAt)} (không sửa được)`], ["Số lồng", `${num(lot.cageCount, "lồng")} (không sửa được)`]]} />
    <div className="card form">
      <p className="form__intro">Luống thu</p>
      <LaneChoice lanes={mergeLanes(lot.laneNumbers, raftLanes)} value={draft.lanes} onChange={(lanes) => set({ lanes, finished: draft.finished.filter((n) => lanes.includes(n)) })} />
      {draft.lanes.map((n) => <label key={n} className="crew-choice">
        <input type="checkbox" checked={draft.finished.includes(n)} onChange={() => set({ finished: draft.finished.includes(n) ? draft.finished.filter((x) => x !== n) : [...draft.finished, n] })} />
        <span>Đã thu hết luống {n}</span>
      </label>)}
      {canEditEstimate(lot) && <NumberInput label="Kg ước tính" decimal value={draft.estimatedKg} onChange={(estimatedKg) => set({ estimatedKg })} />}
      <PhotoField label="Ảnh thu hoạch." max={LOT_LIMITS.photos} photos={draft.photos} onChange={(photos) => set({ photos })}
        kept={lot.photos.filter((p) => draft.keepPhotos.includes(p.key)).map((p) => ({ id: p.key, url: absoluteUrl(p.url) ?? p.url }))}
        onRemoveKept={(key) => set({ keepPhotos: draft.keepPhotos.filter((k) => k !== key) })} />
    </div>
  </CorrectionFlow>;
}
