import type { HarvestPlanLine, PlanHarvestDraft, RaftHarvestLane } from "@/features/farming/models/HarvestPlan";
import { Button } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { laneBlockReason, numberInput } from "@/features/farming/services/harvestPlanService";
import { harvestLimits, percentText } from "@/features/farming/utils/lanePercents";
import "@/features/farming/components/HarvestLanePicker/HarvestLanePicker.scss";

type LaneChoice = Pick<PlanHarvestDraft, "lanes" | "finished" | "percents">;

/** Bỏ phần trăm đã gõ của luống `n` (luống bỏ chọn hoặc đánh dấu thu hết). */
const withoutPercent = (percents: Record<number, string>, n: number) => Object.fromEntries(Object.entries(percents).filter(([k]) => Number(k) !== n));

/** Chữ dưới số luống: trạng thái hôm nay, kèm phần đã thu khi luống đang thu. */
function stateText(lane: RaftHarvestLane): string {
  if (lane.isOutOfService || lane.state === "OutOfService") return "Ngừng";
  if (lane.isDamaged) return "Hỏng";
  if (lane.state === "Harvested") return "Đã thu";
  if (lane.state === "BeingHarvested") return lane.harvestedPercent != null ? `Đã thu ${numberInput(lane.harvestedPercent)}%` : "Đang thu";
  if (lane.state === "Growing") return "Đang nuôi";
  return "Chưa thả";
}

/**
 * Chọn luống thu của một chuyến, như bản web: bấm ô luống để chọn hoặc bỏ (không chọn sẵn luống nào), luống không chọn được thì mờ và có lý do bên dưới.
 * Mỗi luống đã chọn có ô "Thu hết" bật sẵn: backend tự ghi phần còn lại của luống. Bỏ dấu khi luống còn hàu, rồi nhập "% đã thu trong chuyến này" (bắt buộc,
 * lớn hơn 0, không quá phần còn lại của luống). `percentError` là lỗi phần trăm máy chủ trả, hiện ngay dưới các ô phần trăm.
 */
export function HarvestLanePicker({ lanes, line, value, disabled, percentError, onChange }: {
  lanes: RaftHarvestLane[]; line: HarvestPlanLine; value: LaneChoice; disabled: boolean; percentError: string; onChange: (next: LaneChoice) => void;
}) {
  const limits = harvestLimits(lanes);
  const shown = lanes.filter((l) => !l.isOutOfService && l.state !== "OutOfService");
  const reasons = new Map(shown.map((l) => [l.laneNumber, laneBlockReason(l, line)]));
  const selectable = shown.filter((l) => reasons.get(l.laneNumber) === null);

  const pick = (choice: LaneChoice, lane: RaftHarvestLane): LaneChoice => ({
    lanes: [...choice.lanes, lane.laneNumber].sort((a, b) => a - b),
    finished: [...choice.finished.filter((n) => n !== lane.laneNumber), lane.laneNumber],
    percents: withoutPercent(choice.percents, lane.laneNumber),
  });
  const toggle = (lane: RaftHarvestLane) => {
    if (!value.lanes.includes(lane.laneNumber)) return onChange(pick(value, lane));
    onChange({
      lanes: value.lanes.filter((n) => n !== lane.laneNumber),
      finished: value.finished.filter((n) => n !== lane.laneNumber),
      percents: withoutPercent(value.percents, lane.laneNumber),
    });
  };
  const pickAll = () => onChange(selectable.filter((l) => !value.lanes.includes(l.laneNumber)).reduce(pick, value));
  const setFinished = (laneNumber: number, on: boolean) =>
    onChange({
      ...value,
      finished: on ? [...value.finished.filter((n) => n !== laneNumber), laneNumber] : value.finished.filter((n) => n !== laneNumber),
      percents: on ? withoutPercent(value.percents, laneNumber) : value.percents,
    });
  const partial = value.lanes.filter((n) => !value.finished.includes(n));

  // Luống không chọn được, gom theo lý do: "Luống 5, 7: chưa thả giống."
  const blocked = new Map<string, number[]>();
  shown.forEach((l) => {
    const reason = reasons.get(l.laneNumber);
    if (reason) blocked.set(reason, [...(blocked.get(reason) ?? []), l.laneNumber]);
  });

  if (shown.length === 0) return <p className="form__hint">Bè chưa có luống nào. Kiểm tra lại bè trong mục Vùng nuôi.</p>;
  return (
    <div className="form">
      <p className="form__hint">Bấm vào luống để chọn hoặc bỏ. Bỏ dấu Thu hết nếu luống còn hàu.</p>
      <div className="lane-grid">
        {shown.map((l) => {
          const active = value.lanes.includes(l.laneNumber);
          return (
            <button key={l.id} type="button" className={`lane-tile${active ? " is-active" : ""}`} aria-pressed={active}
              disabled={disabled || reasons.get(l.laneNumber) !== null} onClick={() => toggle(l)}>
              <span className="lane-tile__number">{l.laneNumber}</span>
              <span className="lane-tile__state">{stateText(l)}</span>
            </button>
          );
        })}
      </div>
      <div className="action-row">
        <Button size="large" variant="secondary" disabled={disabled || selectable.length === 0} onClick={pickAll}>Chọn tất cả luống thu được</Button>
        <Button size="large" variant="secondary" disabled={disabled || value.lanes.length === 0} onClick={() => onChange({ lanes: [], finished: [], percents: {} })}>Bỏ chọn</Button>
      </div>
      <p className="form__hint" role="status">{value.lanes.length ? `Đã chọn ${value.lanes.length} luống: ${value.lanes.join(", ")}.` : "Chưa chọn luống nào."}</p>
      {selectable.length === 0 && <p className="form__hint">Chưa có luống nào thu được. Luống cần được thả giống và đang hoạt động.</p>}
      {[...blocked].map(([reason, numbers]) => (
        <p key={reason} className="form__hint">Luống {numbers.join(", ")}: {reason}</p>
      ))}
      {value.lanes.map((n) => (
        <div key={n} className="form">
          <label className="crew-choice">
            <input type="checkbox" checked={value.finished.includes(n)} disabled={disabled} onChange={(e) => setFinished(n, e.target.checked)} />
            <span>Thu hết luống {n}</span>
          </label>
          {!value.finished.includes(n) && (
            <NumberInput label={`Luống ${n}: % đã thu trong chuyến này (bắt buộc)`} decimal value={value.percents[n] ?? ""} disabled={disabled}
              helperText={limits[n] !== undefined && limits[n] < 100 ? `Luống còn ${percentText(limits[n])}% chưa thu.` : "Ước lượng bằng mắt phần luống đã thu trong chuyến này."}
              onChange={(v) => onChange({ ...value, percents: { ...value.percents, [n]: v } })} />
          )}
        </div>
      ))}
      {partial.length > 0 && <FormError text={percentError} />}
    </div>
  );
}
