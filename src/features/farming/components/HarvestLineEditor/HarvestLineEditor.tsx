import type { BusyLeads, EligibleRaft, HarvestPlanLineDraft } from "@/features/farming/models/HarvestPlan";
import { Button, Input, Select } from "zmp-ui";

import { Loadable } from "@/components/Loadable/Loadable";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { PLAN_NOTE_LIMIT } from "@/features/farming/utils/harvestPlanEdit";
import { planResponsibles } from "@/features/workforce/services/workDayPlanService";
import { useLoad } from "@/hooks/useLoad";
import { date } from "@/utils/format";

/** Một dòng của kế hoạch: bè, số lồng dự kiến, số người cần, người phụ trách (danh sách theo vùng của bè). `busyLeads`: kế hoạch lập thay cho gắn vào một chuyến, phải chọn người phụ trách và ghi rõ ai đang phụ trách chuyến kia. */
export function HarvestLineEditor({ title, line, raft, day, busy, options, taken, busyLeads, onPick, onChange, onRemove }: {
  title: string; line: HarvestPlanLineDraft; raft: EligibleRaft | undefined; day: string; busy: boolean; options: EligibleRaft[]; taken: string[]; busyLeads?: BusyLeads;
  onPick: (raftId: string) => void; onChange: (patch: Partial<HarvestPlanLineDraft>) => void; onRemove?: () => void;
}) {
  const zoneId = raft?.zone.id ?? "";
  const leads = useLoad(() => (zoneId ? planResponsibles(zoneId) : Promise.resolve([])), [zoneId]);
  // Chỉ nhắc, không chặn: hàu của bè chưa đủ ngày thu vào ngày đã chọn.
  const early = raft?.expectedHarvestDate && raft.expectedHarvestDate > day ? raft.expectedHarvestDate : null;
  return (
    <div className="card form">
      <p className="block__title">{title}</p>
      <Select label="Bè (bắt buộc)" placeholder="Chọn bè" value={line.raftId} disabled={busy} closeOnSelect onChange={(v) => onPick(String(v))}>
        {options.map((r) => (
          <Select.Option key={r.raftId} value={r.raftId} disabled={taken.includes(r.raftId)}
            title={`${r.raftCode} · vùng ${r.zone.code}${r.product ? ` · ${r.product.name}` : ""}`} />
        ))}
      </Select>
      {raft && raft.lanes.length > 0 && <p className="form__hint">{raft.lanes.filter((l) => l.state === "Free").length}/{raft.lanes.length} luống còn thu được.</p>}
      {early && <p className="form__hint">Hàu của bè dự kiến đủ ngày thu từ {date(early)}. Thu sớm hơn vẫn lưu được.</p>}
      <NumberInput label="Số lồng dự kiến (không bắt buộc)" decimal value={line.cages} disabled={busy} onChange={(cages) => onChange({ cages })}
        helperText="Gợi ý theo phần các đơn còn thiếu. 0,5 là nửa lồng." />
      <NumberInput label="Số người cần (bắt buộc)" value={line.people} disabled={busy} onChange={(people) => onChange({ people })}
        helperText="Không tính người phụ trách. Mời người ở kế hoạch ngày làm của bè sau khi lưu." />
      {zoneId && (
        <Loadable data={leads.data} error={leads.error} reload={() => void leads.reload()}>
          {(items) => (
            <Select label={busyLeads ? "Người phụ trách (bắt buộc)" : "Người phụ trách"} placeholder="Chọn người phụ trách" value={line.responsible} disabled={busy} closeOnSelect onChange={(v) => onChange({ responsible: String(v) })}>
              {!busyLeads && (!line.id || !line.responsible) && <Select.Option value="" title="Mặc định: Quản lý vùng của vùng" />}
              {items.map((l) => (
                <Select.Option key={l.accountId} value={l.accountId}
                  title={`${l.name}${l.isCaller ? " (tôi)" : ""}${busyLeads?.people.some((p) => p.id === l.accountId) ? ` · đang phụ trách ${busyLeads.planCode}` : ""}`} />
              ))}
            </Select>
          )}
        </Loadable>
      )}
      {line.note !== undefined && (
        <Input label="Ghi chú cho bè (không bắt buộc)" value={line.note} maxLength={PLAN_NOTE_LIMIT.line} disabled={busy} onChange={(e) => onChange({ note: e.target.value })} />
      )}
      {onRemove && (
        <Button fullWidth size="large" variant="secondary" type="danger" disabled={busy} onClick={onRemove}>
          Bỏ bè này
        </Button>
      )}
    </div>
  );
}
