import type { HarvestPlanLine, PlanHarvestDraft, RaftHarvestLane } from "@/features/farming/models/HarvestPlan";
import { Button } from "zmp-ui";

import { NumberInput } from "@/components/NumberInput/NumberInput";
import { laneBlockReason, numberInput, remainingPercent } from "@/features/farming/services/harvestPlanService";
import { parseNumber } from "@/utils/format";
import "@/features/farming/components/HarvestLanePicker/HarvestLanePicker.scss";

type LaneChoice = Pick<PlanHarvestDraft, "lanes" | "finished" | "percents">;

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
 * Mỗi luống đã chọn có ô phần trăm thu thêm trong chuyến này (mặc định phần còn lại của luống) và ô "Thu hết": tự bật khi phần trăm bằng phần còn lại, tự tắt
 * khi ít hơn; bấm tay vào ô "Thu hết" thì không đổi phần trăm. Phần trăm độc lập với số lồng.
 */
export function HarvestLanePicker({ lanes, line, value, disabled, onChange }: {
  lanes: RaftHarvestLane[]; line: HarvestPlanLine; value: LaneChoice; disabled: boolean; onChange: (next: LaneChoice) => void;
}) {
  const shown = lanes.filter((l) => !l.isOutOfService && l.state !== "OutOfService");
  const reasons = new Map(shown.map((l) => [l.laneNumber, laneBlockReason(l, line)]));
  const selectable = shown.filter((l) => reasons.get(l.laneNumber) === null);
  const byNumber = new Map(shown.map((l) => [l.laneNumber, l]));

  const pick = (choice: LaneChoice, lane: RaftHarvestLane): LaneChoice => {
    const left = remainingPercent(lane);
    return {
      lanes: [...choice.lanes, lane.laneNumber].sort((a, b) => a - b),
      finished: [...choice.finished.filter((n) => n !== lane.laneNumber), lane.laneNumber],
      percents: { ...choice.percents, [lane.laneNumber]: left > 0 ? numberInput(left) : "" },
    };
  };
  const toggle = (lane: RaftHarvestLane) => {
    if (!value.lanes.includes(lane.laneNumber)) return onChange(pick(value, lane));
    const percents = { ...value.percents };
    delete percents[lane.laneNumber];
    onChange({ lanes: value.lanes.filter((n) => n !== lane.laneNumber), finished: value.finished.filter((n) => n !== lane.laneNumber), percents });
  };
  const pickAll = () => onChange(selectable.filter((l) => !value.lanes.includes(l.laneNumber)).reduce(pick, value));
  const setPercent = (laneNumber: number, text: string) => {
    const lane = byNumber.get(laneNumber);
    const typed = parseNumber(text);
    const finished = value.finished.filter((n) => n !== laneNumber);
    // Thu ít hơn phần còn lại thì luống chưa hết; bằng hoặc hơn thì coi như thu hết (backend cũng tự đánh dấu khi luống đủ 100%).
    const ended = typed === null || !lane ? value.finished : typed < remainingPercent(lane) ? finished : [...finished, laneNumber];
    onChange({ ...value, percents: { ...value.percents, [laneNumber]: text }, finished: ended });
  };
  const setFinished = (laneNumber: number, on: boolean) =>
    onChange({ ...value, finished: on ? [...value.finished.filter((n) => n !== laneNumber), laneNumber] : value.finished.filter((n) => n !== laneNumber) });

  // Luống không chọn được, gom theo lý do: "Luống 5, 7: chưa thả giống."
  const blocked = new Map<string, number[]>();
  shown.forEach((l) => {
    const reason = reasons.get(l.laneNumber);
    if (reason) blocked.set(reason, [...(blocked.get(reason) ?? []), l.laneNumber]);
  });

  if (shown.length === 0) return <p className="form__hint">Bè chưa có luống nào. Kiểm tra lại bè trong mục Vùng nuôi.</p>;
  return (
    <div className="form">
      <p className="form__hint">Bấm vào luống để chọn hoặc bỏ. Mặc định thu hết phần còn lại của luống; luống chưa thu hết thì sửa phần trăm bên dưới.</p>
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
      {value.lanes.map((n) => {
        const lane = byNumber.get(n);
        const left = lane ? remainingPercent(lane) : 100;
        return (
          <div key={n} className="lane-share">
            <NumberInput label={`Luống ${n}: phần trăm thu thêm lần này`} decimal value={value.percents[n] ?? ""} disabled={disabled}
              onChange={(text) => setPercent(n, text)} helperText={left < 100 ? `Còn ${numberInput(left)}% có thể thu.` : "Để trống nếu không ghi phần trăm."} />
            <label className="crew-choice">
              <input type="checkbox" checked={value.finished.includes(n)} disabled={disabled} onChange={(e) => setFinished(n, e.target.checked)} />
              <span>Thu hết luống {n}</span>
            </label>
          </div>
        );
      })}
    </div>
  );
}
