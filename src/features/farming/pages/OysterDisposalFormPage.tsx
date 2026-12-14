import type { DisposalDraft, DisposalLineDraft, OysterDisposal } from "@/features/farming/models/OysterDisposal";
import type { ZoneLookupItem } from "@/features/farming/models/Zone";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, Input, Select, useLocation, useNavigate, useParams } from "zmp-ui";

import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { DisposalLotSheet } from "@/features/farming/components/DisposalLotSheet/DisposalLotSheet";
import { zoneLookup } from "@/features/farming/services/farmService";
import { getHarvestLot } from "@/features/farming/services/harvestLotService";
import { createDisposal, getDisposal, updateDisposal } from "@/features/farming/services/oysterDisposalService";
import {
  DISPOSAL_LIMITS, DISPOSAL_STATUS, disposalDraft, disposalError, disposalTotal, emptyDisposal, linesOfLot,
} from "@/features/farming/utils/oysterDisposal";
import { useAction } from "@/hooks/useAction";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { num } from "@/utils/format";

/** Lập phiếu xuất hủy hàu (`/new`, `?lot=` từ lô thu hoạch, `?copy=` chép phiếu khác) hoặc sửa phiếu (`/:id/edit`). */
export default function OysterDisposalFormPage() {
  const { id = "" } = useParams();
  const query = new URLSearchParams(useLocation().search);
  const lotId = query.get("lot") ?? "";
  const copyId = query.get("copy") ?? "";
  const can = useBusinessPermission();
  const loaded = useLoad(async () => {
    const [zones, disposal, lot] = await Promise.all([zoneLookup(), id || copyId ? getDisposal(id || copyId) : null, lotId ? getHarvestLot(lotId) : null]);
    const usable = zones.filter((z) => can("PRODUCT_DISPOSALS", id ? "Edit" : "Create", z.id));
    if (disposal) {
      // Lô không đọc được thì vẫn sửa được dòng, chỉ không biết lô còn bao nhiêu kg.
      const lots = await Promise.all([...new Set(disposal.lines.map((l) => l.harvestLotId))].map((x) => getHarvestLot(x).catch(() => null)));
      const draft = disposalDraft(disposal, lots.filter((l) => l !== null), !id);
      return { zones: usable, disposal: id ? disposal : null, draft };
    }
    if (lot) return { zones: usable, disposal: null, draft: { ...emptyDisposal(lot.zoneId), lines: linesOfLot(lot) } };
    return { zones: usable, disposal: null, draft: emptyDisposal(usable.length === 1 ? usable[0].id : "") };
  }, [id, lotId, copyId]);

  return loaded.data && loaded.data.disposal?.statusId !== DISPOSAL_STATUS.cancelled
    ? <DisposalForm key={loaded.data.disposal?.rowVersion ?? "new"} {...loaded.data} />
    : <ManagePage title="Xuất hủy hàu">
      <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>
        {() => <Empty icon="zi-lock" title="Phiếu đã hủy" text="Phiếu đã hủy không sửa được. Hãy chép thành phiếu mới." />}
      </Loadable>
    </ManagePage>;
}

function DisposalForm({ zones, disposal, draft: initial }: { zones: ZoneLookupItem[]; disposal: OysterDisposal | null; draft: DisposalDraft }) {
  const navigate = useNavigate();
  const owner = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const { busy, run } = useAction();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  const completed = disposal?.statusId === DISPOSAL_STATUS.completed;

  const set = (patch: Partial<DisposalDraft>) => { setDraft((d) => ({ ...d, ...patch })); setError(""); };
  const setLine = (index: number, patch: Partial<DisposalLineDraft>) => set({ lines: draft.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)) });

  const pick = async (lotId: string) => {
    const lot = await run(() => getHarvestLot(lotId));
    if (!lot) return;
    const added = linesOfLot(lot, draft.lines);
    setPicking(false);
    if (added.length) set({ lines: [...draft.lines, ...added] });
    else setError(`Lô ${lot.lotCode} đã có trong phiếu hoặc không còn hàng.`);
  };

  const save = async (complete: boolean) => {
    const problem = disposalError(draft, complete || completed);
    setError(problem);
    if (problem || busy) return;
    const saved = await run(() => (disposal ? updateDisposal(disposal, draft, complete) : createDisposal(draft, complete)), complete ? "Đã hoàn thành phiếu xuất hủy." : "Đã lưu phiếu xuất hủy.");
    if (!saved) return;
    if (disposal) navigate(-1);
    else navigate(`/manage/disposals/${saved.id}`, { replace: true });
  };

  const footer = completed
    ? <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save(false)}>Lưu thay đổi</Button>
    : <div className="sheet-actions">
      <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save(true)}>Hoàn thành</Button>
      <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void save(false)}>Lưu tạm</Button>
    </div>;

  return (
    <ManagePage title={disposal ? `Sửa phiếu ${disposal.code}` : "Lập phiếu xuất hủy"} footer={footer}>
      <p className="form__intro">{completed ? "Lưu thay đổi thì số kg trừ ở các lô được tính lại theo phiếu." : "Hoàn thành thì số kg trừ khỏi lô. Lưu tạm thì chưa trừ."}</p>
      <div className="card form">
        {draft.lines.length
          ? <Facts items={[["Vùng nuôi", zones.find((z) => z.id === draft.zoneId)?.name ?? disposal?.zoneCode ?? "Vùng của lô"]]} />
          : <Select label="Vùng nuôi" placeholder="Chọn vùng" value={draft.zoneId || undefined} closeOnSelect disabled={busy} onChange={(v) => set({ zoneId: String(v) })}>
            {zones.map((z) => <Select.Option key={z.id} value={z.id} title={z.name ?? z.code ?? ""} />)}
          </Select>}
        {owner && <Input label="Thời điểm xuất hủy (bỏ trống là lúc lưu)" type={"datetime-local" as never} value={draft.disposedAt} disabled={busy} onChange={(e) => set({ disposedAt: e.target.value })} />}
        <Input.TextArea label="Lý do xuất hủy" value={draft.reason} maxLength={DISPOSAL_LIMITS.text} showCount disabled={busy} onChange={(e) => set({ reason: e.target.value })} />
        <Input.TextArea label="Ghi chú (không bắt buộc)" value={draft.notes} maxLength={DISPOSAL_LIMITS.text} showCount disabled={busy} onChange={(e) => set({ notes: e.target.value })} />
      </div>
      <Section title="Hàu xuất hủy">
        {draft.lines.map((line, i) => <div key={`${line.lotId}-${line.productId}`} className="card form">
          <h3 className="block__title">{line.productName} · lô {line.lotCode}</h3>
          <NumberInput label="Số kg xuất hủy" decimal value={line.kg} disabled={busy} onChange={(kg) => setLine(i, { kg })}
            helperText={line.availableKg !== null ? `Lô còn ${num(line.availableKg, "kg")}` : undefined} />
          <Input label="Ghi chú (không bắt buộc)" value={line.note} maxLength={DISPOSAL_LIMITS.note} disabled={busy} onChange={(e) => setLine(i, { note: e.target.value })} />
          <Button fullWidth variant="tertiary" type="danger" disabled={busy} onClick={() => set({ lines: draft.lines.filter((_, j) => j !== i) })}>Bỏ dòng này</Button>
        </div>)}
        <Button fullWidth size="large" variant="secondary" disabled={busy || !draft.zoneId} onClick={() => setPicking(true)}>Thêm lô cần xuất hủy</Button>
        {!draft.zoneId && <p className="form__hint">Chọn vùng nuôi trước rồi thêm lô.</p>}
        {draft.lines.length > 0 && <p className="form__intro">Tổng: {num(Number(disposalTotal(draft).toFixed(3)), "kg")}</p>}
        <FormError text={error} />
      </Section>
      <DisposalLotSheet visible={picking} zoneId={draft.zoneId} busy={busy} onClose={() => setPicking(false)} onPick={(lotId) => void pick(lotId)} />
    </ManagePage>
  );
}
