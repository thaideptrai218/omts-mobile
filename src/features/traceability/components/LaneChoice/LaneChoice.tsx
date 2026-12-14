import "@/features/farming/components/HarvestLanePicker/HarvestLanePicker.scss";

/** Lưới chọn luống: bấm để chọn hoặc bỏ. */
export function LaneChoice({ lanes, value, disabled, onChange }: { lanes: readonly number[]; value: readonly number[]; disabled?: boolean; onChange: (lanes: number[]) => void }) {
  const toggle = (n: number) => onChange(value.includes(n) ? value.filter((x) => x !== n) : [...value, n].sort((a, b) => a - b));
  return <div className="lane-grid">
    {lanes.map((n) => <button key={n} type="button" className={`lane-tile${value.includes(n) ? " is-active" : ""}`} aria-pressed={value.includes(n)} disabled={disabled} onClick={() => toggle(n)}>
      <span className="lane-tile__number">{n}</span>
      <span className="lane-tile__state">{value.includes(n) ? "Đã chọn" : "Chưa chọn"}</span>
    </button>)}
  </div>;
}
