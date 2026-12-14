import type { LaneAction, LaneActionDraft, LaneIncident, LaneProgressDraft, LaneTarget } from "@/features/farming/models/Lane";
import { useState } from "react";
import { Button, useParams, useSnackbar } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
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
import { LaneActionSheet } from "@/features/farming/components/LaneActionSheet/LaneActionSheet";
import { raftProgress } from "@/features/farming/services/cultivationService";
import { getRaft, USAGE } from "@/features/farming/services/farmService";
import { addIncidentPhoto, changeLaneProgress, laneHistory, saveLaneAction } from "@/features/farming/services/laneService";
import { percentText } from "@/features/farming/utils/lanePercents";
import {
  incidentMaterials, incidentText, LANE_ACTION_DONE, LANE_ACTION_TEXT, LANE_LIMITS, LANE_REMOVED, laneActions, laneHasSeed, laneLabel, progressChangeText, progressDraft, progressError,
} from "@/features/farming/utils/laneText";
import { useAction } from "@/hooks/useAction";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { absoluteUrl } from "@/services/httpClient";
import { choosePhoto } from "@/services/zaloService";
import { date, dateTime } from "@/utils/format";

/** Một luống của bè: trạng thái hôm nay, báo hỏng, sửa, ngừng dùng, dùng lại, chỉnh phần trăm đã thả, đã thu và lịch sử. */
export default function LanePage() {
  const { raftId = "", laneNumber: laneText = "" } = useParams();
  const laneNumber = Number(laneText);
  const can = useBusinessPermission();
  const { busy, run } = useAction();
  const { openSnackbar } = useSnackbar();
  const loaded = useLoad(async () => {
    const [raft, progress, incidents] = await Promise.all([getRaft(raftId), raftProgress(raftId), laneHistory(raftId, laneNumber)]);
    const lane = progress.lanes.find((l) => l.laneNumber === laneNumber) ?? null;
    return { raft, progress, incidents, lane };
  }, [raftId, laneNumber]);
  const [action, setAction] = useState<LaneAction | null>(null);
  const [draft, setDraft] = useState<LaneProgressDraft | null>(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const data = loaded.data;
  const target: LaneTarget | null = data?.lane ? { raftId, rowVersion: data.raft.rowVersion ?? "", laneNumber, state: data.lane.state } : null;

  const saveAction = async (form: LaneActionDraft): Promise<boolean> => {
    if (!target || !action) return false;
    const saved = await run(() => saveLaneAction(target, action, form), LANE_ACTION_DONE[action]);
    if (saved) await loaded.reload();
    return !!saved;
  };

  const saveProgress = async (reason: string): Promise<boolean> => {
    const version = data?.progress.cycle?.rowVersion;
    if (!target || !draft || !version) return false;
    const saved = await run(() => changeLaneProgress(target, draft, reason, version), "Đã lưu tiến độ luống.");
    if (saved) { setDraft(null); await loaded.reload(); }
    return !!saved;
  };

  // Không khóa nút khi đang chọn ảnh: người dùng đóng bộ chọn thì SDK không báo gì.
  const addPhoto = async (incident: LaneIncident) => {
    let photo: Blob | null;
    try {
      photo = await choosePhoto();
    } catch (cause) {
      openSnackbar({ text: cause instanceof Error ? cause.message : "Chưa lấy được ảnh.", type: "error", duration: 6000 });
      return;
    }
    if (!photo) return;
    const file = photo;
    if (await run(() => addIncidentPhoto({ raftId, laneNumber }, incident.id, file), "Đã thêm ảnh.")) await loaded.reload();
  };

  return (
    <ManagePage title={data ? `Luống ${laneNumber} · bè ${data.raft.code}` : `Luống ${laneNumber}`}>
      <Loadable data={data} error={loaded.error} reload={() => void loaded.reload()}>{({ raft, progress, incidents, lane }) => {
        if (!lane) return <Empty icon="zi-info-circle" title="Không tìm thấy luống này" text="Luống có thể đã được gỡ khỏi bè." />;
        const writable = raft.statusId === USAGE.inUse && can("CULTIVATION_CYCLES", "Edit", raft.zone.id);
        const usable = !lane.isDamaged && !lane.isOutOfService && lane.statusId !== LANE_REMOVED;
        const seeds = progress.seedLots?.find((s) => s.laneNumber === laneNumber)?.seedLots ?? [];
        return <>
          <div className="card form"><Badge {...laneLabel(lane)} /></div>
          <Facts items={[
            ["Chu kỳ", progress.cycle ? `Từ ${date(progress.cycle.startDate)}` : "Bè chưa có chu kỳ đang nuôi"],
            ["Đã thả giống", progress.cycle ? `${percentText(lane.seededPercent)}%` : null],
            ["Đã thu hoạch", progress.cycle ? (lane.harvestedPercent === null ? "Chưa ghi phần trăm" : `${percentText(lane.harvestedPercent)}%`) : null],
            ["Giống trên luống", seeds.map((s) => `${s.code} (${s.dates.map((d) => date(d)).join(", ")})`).join("; ")],
            ["Sửa tiến độ gần nhất", lane.lastModifiedAt ? `${dateTime(lane.lastModifiedAt)}${lane.lastModifiedByName ? ` · ${lane.lastModifiedByName}` : ""}` : null],
          ]} />
          {draft
            ? <div className="card form">
              <p className="form__intro">Phần trăm là ước lượng bằng mắt. Chỉ sửa khi số đang ghi không đúng.</p>
              <NumberInput label="% đã thả giống" decimal value={draft.seeded} disabled={busy} onChange={(seeded) => { setDraft({ ...draft, seeded }); setError(""); }} />
              <NumberInput label="% đã thu hoạch" decimal value={draft.harvested} disabled={busy} onChange={(harvested) => { setDraft({ ...draft, harvested }); setError(""); }} />
              <FormError text={error} />
              <div className="sheet-actions">
                <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => { const problem = progressError(lane, draft); setError(problem); if (!problem) setAsking(true); }}>Lưu tiến độ</Button>
                <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => { setDraft(null); setError(""); }}>Không, quay lại</Button>
              </div>
            </div>
            : writable && <div className="button-stack">
              {progress.cycle && usable && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => { setDraft(progressDraft(lane)); setError(""); }}>Sửa tiến độ luống</Button>}
              {laneActions(lane).map((a) => <Button key={a} fullWidth size="large" variant="secondary" type={a === "stop" ? "danger" : "highlight"} disabled={busy} onClick={() => setAction(a)}>{LANE_ACTION_TEXT[a]}</Button>)}
            </div>}

          <Section title="Lịch sử luống">
            {incidents.length ? incidents.map((i) => <div key={i.id} className="card form">
              <Facts items={[
                [incidentText(i), dateTime(i.occurredAt)],
                ["Người ghi", i.recordedByName],
                ["Lý do", i.reason],
                ["Vật tư đã dùng", incidentMaterials(i)],
                ["Phiếu xuất", [...new Set(i.materials.map((m) => m.issueCode).filter(Boolean))].join(", ")],
                ["Giống trên luống", i.hadSeed ? "Ghi là mất" : null],
              ]} />
              {i.photos.length > 0 && <PhotoGrid photos={i.photos.map((p) => ({ id: p.id, url: absoluteUrl(p.url) ?? p.url }))} alt="Ảnh sự cố" />}
              {writable && i.photos.length < LANE_LIMITS.photos && <Button fullWidth variant="tertiary" disabled={busy} onClick={() => void addPhoto(i)}>Thêm ảnh</Button>}
            </div>) : <Empty title="Luống chưa có sự cố nào" />}
          </Section>

          {!!lane.progressHistory?.length && <Section title="Các lần sửa tiến độ">
            <Rows>{lane.progressHistory.map((h, i) => <Row key={`${h.at}-${i}`} title={progressChangeText(h)} meta={[dateTime(h.at), h.byName, h.reason].filter(Boolean).join(" · ")} />)}</Rows>
          </Section>}

          <LaneActionSheet action={action} hasSeed={laneHasSeed(lane.state)} busy={busy} onClose={() => setAction(null)} onConfirm={saveAction} />
          <ReasonSheet visible={asking} busy={busy} required maxLength={LANE_LIMITS.reason} title="Lý do sửa tiến độ" confirmText="Lưu tiến độ"
            intro="Số mới thay cho số tính từ các phiên thả giống và chuyến thu trước đó." onClose={() => setAsking(false)} onConfirm={saveProgress} />
        </>;
      }}</Loadable>
    </ManagePage>
  );
}
