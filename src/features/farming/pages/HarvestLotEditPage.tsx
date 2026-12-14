import type { HarvestLot, LotCorrection } from "@/features/farming/models/HarvestLot";
import type { RaftHarvestLane } from "@/features/farming/models/HarvestPlan";
import { useState } from "react";
import { Button, useNavigate, useParams } from "zmp-ui";

import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { PhotoField } from "@/components/PhotoField/PhotoField";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { Section } from "@/components/Section/Section";
import { correctHarvestLot, getHarvestLot } from "@/features/farming/services/harvestLotService";
import { raftHarvestLanes } from "@/features/farming/services/harvestPlanService";
import { canEditEstimate, correctionError, correctionLanes, LOT_LIMITS, lotCorrection } from "@/features/farming/utils/harvestLotText";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { absoluteUrl } from "@/services/httpClient";
import { dateTime, num } from "@/utils/format";
import "@/features/farming/components/HarvestLanePicker/HarvestLanePicker.scss";

/** Sửa lô đã ghi (HARVEST-01.1): luống thu, luống đã thu hết, ảnh; kèm lý do. Số lồng và số kg không sửa ở đây: kg sửa bằng cân lại. */
export default function HarvestLotEditPage() {
  const { id = "" } = useParams();
  const loaded = useLoad(async () => {
    const lot = await getHarvestLot(id);
    // Bè không đọc được (đã ngừng dùng...) thì vẫn sửa được các luống lô đang có.
    const lanes = lot.canCorrect ? await raftHarvestLanes(lot.raftId).then((raft) => raft.lanes, () => [] as RaftHarvestLane[]) : [];
    return { lot, lanes };
  }, [id]);
  if (loaded.data?.lot.canCorrect) return <EditForm {...loaded.data} />;
  return <ManagePage title="Sửa lô thu hoạch">
    <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>
      {() => <Empty icon="zi-lock" title="Không sửa được lô này" text="Chu kỳ phải đang mở, vùng và bè đang dùng, và người sửa phải là người ghi nhận hoặc Chủ HTX." />}
    </Loadable>
  </ManagePage>;
}

function EditForm({ lot, lanes }: { lot: HarvestLot; lanes: RaftHarvestLane[] }) {
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [draft, setDraft] = useState<LotCorrection>(() => lotCorrection(lot));
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const set = (patch: Partial<LotCorrection>) => { setDraft((d) => ({ ...d, ...patch })); setError(""); };
  const toggle = (list: number[], n: number) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n].sort((a, b) => a - b));

  const pickLane = (n: number) => {
    const next = toggle(draft.lanes, n);
    set({ lanes: next, finished: draft.finished.filter((x) => next.includes(x)) });
  };

  const review = () => {
    const problem = correctionError(lot, draft);
    setError(problem);
    if (!problem) setAsking(true);
  };

  const save = async (reason: string): Promise<boolean> => {
    const saved = await run(() => correctHarvestLot(lot, draft, reason), `Đã sửa lô ${lot.lotCode}.`);
    if (saved) navigate(-1);
    return !!saved;
  };

  return <ManagePage title={`Sửa lô ${lot.lotCode}`} footer={<Button fullWidth size="large" loading={busy} disabled={busy} onClick={review}>Lưu thay đổi</Button>}>
    <Facts items={[
      ["Bè", `${lot.raftCode} · vùng ${lot.zoneCode}`],
      ["Thu lúc", dateTime(lot.harvestedAt)],
      ["Số lồng", `${num(lot.cageCount, "lồng")} (không sửa được)`],
      ["Kg cân", lot.weighedKg !== null ? num(lot.weighedKg, "kg") : null],
    ]} />
    <Section title="Luống thu">
      <div className="card form">
        <p className="form__hint">Bấm vào luống để chọn hoặc bỏ.</p>
        <div className="lane-grid">
          {correctionLanes(lot, lanes).map((n) => {
            const active = draft.lanes.includes(n);
            return <button key={n} type="button" className={`lane-tile${active ? " is-active" : ""}`} aria-pressed={active} disabled={busy} onClick={() => pickLane(n)}>
              <span className="lane-tile__number">{n}</span>
              <span className="lane-tile__state">{active ? "Đã chọn" : "Chưa chọn"}</span>
            </button>;
          })}
        </div>
        {draft.lanes.map((n) => <label key={n} className="crew-choice">
          <input type="checkbox" checked={draft.finished.includes(n)} disabled={busy} onChange={() => set({ finished: toggle(draft.finished, n) })} />
          <span>Đã thu hết luống {n}</span>
        </label>)}
      </div>
    </Section>
    <Section title="Số kg và ảnh">
      <div className="card form">
        {canEditEstimate(lot)
          ? <NumberInput label="Kg ước tính" decimal value={draft.estimatedKg} onChange={(estimatedKg) => set({ estimatedKg })} disabled={busy} />
          : <p className="form__hint">{lot.weighedKg !== null ? "Lô đã cân: muốn đổi số kg thì cân lại." : "Số kg thật lấy từ bước cân."}</p>}
        <PhotoField label="Ảnh thu hoạch." max={LOT_LIMITS.photos} photos={draft.photos} disabled={busy} onChange={(photos) => set({ photos })}
          kept={lot.photos.filter((p) => draft.keepPhotos.includes(p.key)).map((p) => ({ id: p.key, url: absoluteUrl(p.url) ?? p.url }))}
          onRemoveKept={(key) => set({ keepPhotos: draft.keepPhotos.filter((k) => k !== key) })} />
        <FormError text={error} />
      </div>
    </Section>
    <ReasonSheet visible={asking} busy={busy} required maxLength={LOT_LIMITS.reason} title="Lý do sửa lô" confirmText="Lưu thay đổi"
      intro="Lý do được lưu trong lịch sử cùng giá trị trước và sau khi sửa." onClose={() => setAsking(false)} onConfirm={save} />
  </ManagePage>;
}
