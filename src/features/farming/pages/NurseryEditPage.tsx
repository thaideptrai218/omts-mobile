import type { NurseryBatch, NurseryDraft } from "@/features/farming/models/Nursery";
import { useState } from "react";
import { Button, Input, useNavigate, useParams } from "zmp-ui";

import DateField from "@/components/DateField/DateField";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { PhotoField } from "@/components/PhotoField/PhotoField";
import { editNursery, getNurseryBatch } from "@/features/farming/services/nurseryService";
import { NURSERY_LIMITS, nurseryDraftError } from "@/features/farming/utils/nurseryText";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { num, todayIso } from "@/utils/format";

/** Sửa đợt ươm (NURSERY-02) khi còn đang ươm: số mảnh, ngày bắt đầu, ghi chú và ảnh. Lô giống và vùng không đổi. */
export default function NurseryEditPage() {
  const { id = "" } = useParams();
  const loaded = useLoad(() => getNurseryBatch(id), [id]);
  if (loaded.data?.canEdit) return <EditForm batch={loaded.data} />;
  return <ManagePage title="Sửa đợt ươm">
    <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>
      {() => <Empty icon="zi-lock" title="Không sửa được" text="Chỉ đợt đang ươm mới sửa được, và bạn cần quyền sửa ở vùng này." />}
    </Loadable>
  </ManagePage>;
}

function EditForm({ batch }: { batch: NurseryBatch }) {
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [draft, setDraft] = useState<NurseryDraft>(() => ({
    seedLotId: batch.seedLot.id, quantity: num(batch.quantityIn), startDate: batch.startDate, note: batch.note ?? "", keepPhotos: batch.startPhotos, photos: [],
  }));
  const [error, setError] = useState("");
  const set = (patch: Partial<NurseryDraft>) => { setDraft((d) => ({ ...d, ...patch })); setError(""); };
  // Số mảnh của đợt này đã rời kho: nhiều nhất là phần còn trong kho cộng phần đợt đang giữ.
  const most = batch.seedLotOnHand + batch.quantityIn;

  const save = async () => {
    const problem = nurseryDraftError(draft, { most, needLot: false, today: todayIso() });
    setError(problem);
    if (problem) return;
    const saved = await run(() => editNursery(batch, draft), "Đã lưu đợt ươm.");
    if (saved) navigate(-1);
  };

  return <ManagePage title={`Sửa ${batch.code}`} footer={<Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>Lưu thay đổi</Button>}>
    <Facts items={[["Vùng ươm", batch.zoneName], ["Lô giống", batch.seedLot.code]]} />
    <div className="button-stack">
      <div className="card form">
        <NumberInput label="Số mảnh vào ươm" decimal value={draft.quantity} onChange={(quantity) => set({ quantity })} disabled={busy} helperText={`Tối đa theo kho: ${num(most, batch.seedLot.unit ?? "mảnh")}`} />
        <DateField label="Ngày bắt đầu ươm" value={draft.startDate || null} onChange={(startDate) => set({ startDate })} disabled={busy} />
        <Input.TextArea label="Ghi chú (không bắt buộc)" value={draft.note} maxLength={NURSERY_LIMITS.note} showCount disabled={busy} onChange={(e) => set({ note: e.target.value })} />
        <PhotoField label="Ảnh hiện trường (bắt buộc)." kept={draft.keepPhotos} onRemoveKept={(photoId) => set({ keepPhotos: draft.keepPhotos.filter((p) => p.id !== photoId) })}
          photos={draft.photos} max={NURSERY_LIMITS.photos} disabled={busy} onChange={(photos) => set({ photos })} />
        <FormError text={error} />
      </div>
    </div>
  </ManagePage>;
}
