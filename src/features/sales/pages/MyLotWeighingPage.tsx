import type { LotTraderCage, LotWeighingSheet } from "@/features/sales/models/LotWeighing";
import { useState } from "react";
import { Button, Sheet, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { CageEntry } from "@/features/sales/components/CageEntry/CageEntry";
import { WeighingCompare } from "@/features/sales/components/WeighingCompare/WeighingCompare";
import { useCageQueue } from "@/features/sales/hooks/useCageQueue";
import { agreeWeighing, cageKg, myWeighingSheet } from "@/features/sales/services/lotWeighingService";
import { kgGap } from "@/features/sales/utils/cageSlots";
import { lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

const KG_HINT = "Nhập số kg lớn hơn 0, tối đa 3 số sau dấu phẩy (ví dụ 48,5).";

/** "48,5" để điền lại ô sửa: dấu phẩy thập phân như người dùng gõ. */
const kgText = (kg: number) => String(kg).replace(".", ",");

/** Việc tiếp theo của thương lái trên phiếu cân, bằng chữ. */
function agreementBadge(data: LotWeighingSheet) {
  if (data.agreement) return <Badge text={`Bạn đã đồng ý ${num(data.agreement.agreedKg, "kg")} lúc ${dateTime(data.agreement.agreedAt)}`} tone="success" />;
  if (data.weighedKg === null) return <Badge text="Chờ HTX hoàn tất phiếu cân" tone="neutral" />;
  if (data.needsCompleting) return <Badge text="HTX đang sửa số cân, chờ HTX hoàn tất lại" tone="neutral" />;
  return data.needsAgreement ? <Badge text="Cần bạn đồng ý số cân" tone="warning" /> : null;
}

/**
 * Phiếu cân của một lô, phía thương lái (chốt 24/11/2026, OMTS-227): thương lái tự cân từng lồng bên cạnh HTX, mỗi lồng lưu ngay lên server, hai cột
 * đặt cạnh nhau theo số lồng (lồng N của bạn đối chiếu với lồng N của HTX). Gõ kg rồi "Xong" để lưu và gõ lồng kế tiếp ngay, các lồng được lưu lần lượt
 * ở nền. Số của HTX là số chính thức: lệch thì báo HTX cân lại và sửa lồng của HTX. HTX hoàn tất phiếu cân xong thì thương lái
 * bấm "Đồng ý số cân" (theo số HTX); chưa đồng ý thì HTX chưa lập được hóa đơn cho lô. Server quyết định ai được đồng ý và lúc nào.
 */
export default function MyLotWeighingPage() {
  const { lotId = "" } = useParams();
  const sheet = useLoad(() => myWeighingSheet(lotId), [lotId]);
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [error, setError] = useState("");
  // Thêm, sửa, xóa lồng đều đi qua một hàng đợi theo thứ tự làm; mỗi thao tác có mã riêng, giữ nguyên khi gửi lại để server không cân trùng.
  const queue = useCageQueue("trader", lotId, { sheet: sheet.data, onSaved: sheet.setData, onStale: () => void sheet.reload() });
  const [leaving, setLeaving] = useState(false);
  const [editing, setEditing] = useState<{ cage: LotTraderCage; position: number } | null>(null);
  const [editKg, setEditKg] = useState("");
  const [removing, setRemoving] = useState(false);
  const [agreeing, setAgreeing] = useState(false);

  const pick = (current: LotWeighingSheet, cageId: string, number: number) => {
    const cage = current.traderCages.find((c) => c.id === cageId);
    if (!cage) return;
    setEditing({ cage, position: number });
    setEditKg(kgText(cage.kg));
    setError("");
  };

  // Sửa và xóa vào cùng hàng đợi với việc thêm lồng: sheet đóng ngay, dòng "Đang lưu…" hiện ở danh sách chưa lưu xong.
  const saveEdit = () => {
    if (!editing) return;
    const value = cageKg(editKg);
    if (value === null) {
      setError(KG_HINT);
      return;
    }
    queue.update(editing.cage.id, editing.position, value);
    setEditing(null);
  };

  const confirmRemove = () => {
    if (!editing) return;
    queue.remove(editing.cage.id, editing.position, editing.cage.kg);
    setRemoving(false);
    setEditing(null);
  };

  const back = () => (queue.pending.length > 0 ? setLeaving(true) : navigate(-1));

  const agree = async (current: LotWeighingSheet) => {
    const saved = await run(() => agreeWeighing(lotId, { rowVersion: current.rowVersion }), `Đã đồng ý số cân lô ${current.lotCode}`);
    setAgreeing(false);
    // HTX vừa sửa hoặc hoàn tất lại phiếu cân sau khi mở (409): đọc lại để xem số mới rồi đồng ý lại.
    if (saved) sheet.setData(saved);
    else void sheet.reload();
  };

  return (
    <ManagePage title="Phiếu cân" onBack={back}>
      <Loadable data={sheet.data} error={sheet.error} reload={() => void sheet.reload()}>
        {(data) => {
          const product = data.products[0];
          const gap = kgGap(data.cagesKg, data.traderCagesKg);
          return (
            <>
              <Facts items={[
                ["Lô", data.lotCode],
                ["Đơn", data.orderCodes.length ? data.orderCodes.join(", ") : null],
                ["Loại hàu", product?.productName],
                ["Số lồng lúc thu", num(data.harvestedCages, "lồng")],
                ["Trạng thái", lotStatusLabel(data.statusId, data.status).text],
                ["HTX đã chốt", data.weighedKg !== null ? `${num(data.weighedKg, "kg")} (lúc ${dateTime(data.weighedAt)})` : null],
              ]} />

              <div className="card weighing-total">
                <p className="weighing-total__meta">Số chính thức của HTX</p>
                <p className="weighing-total__value">{num(data.cagesKg, "kg")}</p>
                <p className="weighing-total__meta">
                  HTX cân {num(data.cages.length, "lồng")}; bạn cân {num(data.traderCages.length)} / {num(data.cageSlots, "lồng")}, {num(data.traderCagesKg, "kg")}
                </p>
                {agreementBadge(data)}
              </div>

              <p className="form__intro">
                Bạn cân cùng HTX ở cảng để đối chiếu. Số của HTX là số chính thức để lập hóa đơn: lồng nào lệch thì báo HTX cân lại và sửa lồng của HTX.
              </p>

              {data.canEdit ? (
                <CageEntry
                  cageSlots={data.cageSlots}
                  cages={data.traderCages}
                  pending={queue.pending}
                  labelFor={(n) => `Số kg bạn cân được ở lồng ${n}`}
                  onAdd={queue.add}
                  onRetry={queue.retry}
                  onDiscard={queue.discard}
                  onPick={(cage) => pick(data, cage.id, cage.number)}
                />
              ) : (
                <p className="form__intro">Lô đã đóng nên không cân thêm hay sửa lồng được nữa.</p>
              )}

              <Section title="Đối chiếu với HTX">
                {data.canEdit && data.traderCages.length > 0 && <p className="form__hint">Bấm vào một dòng để sửa hoặc xóa lồng bạn đã cân.</p>}
                <WeighingCompare cages={data.cages} traderCages={data.traderCages} cageSlots={data.cageSlots} cagesKg={data.cagesKg} traderCagesKg={data.traderCagesKg}
                  editable="trader" onPick={data.canEdit ? (cageId, number) => pick(data, cageId, number) : undefined} />
              </Section>

              {data.canAgree && (
                <div className="button-stack">
                  {queue.pending.length > 0 && <p className="form__hint">Còn {num(queue.pending.length, "lồng")} của bạn chưa lưu xong. Đợi lưu xong, hoặc gửi lại hay bỏ lồng bị lỗi, rồi đồng ý.</p>}
                  <Button fullWidth size="large" disabled={busy || queue.pending.length > 0} onClick={() => setAgreeing(true)}>Đồng ý số cân</Button>
                </div>
              )}

              <ConfirmSheet
                visible={agreeing}
                title="Đồng ý số cân?"
                message={`Lô ${data.lotCode}: HTX chốt ${num(data.cages.length, "lồng")}, tổng ${num(data.weighedKg ?? data.cagesKg, "kg")}. ${
                  gap ? `Bạn cân được ${num(data.traderCagesKg, "kg")}, ${gap} so với HTX. ` : "Khớp với số bạn cân. "
                }Số chính thức là số của HTX: đồng ý xong thì HTX lập hóa đơn theo số này. Chưa đồng ý thì báo HTX cân lại lồng lệch.`}
                confirmText="Đồng ý số cân"
                busy={busy}
                onClose={() => setAgreeing(false)}
                onConfirm={() => void agree(data)}
              />
            </>
          );
        }}
      </Loadable>

      <Sheet visible={editing !== null && !removing} onClose={() => setEditing(null)} autoHeight mask handler swipeToClose title={editing ? `Sửa lồng ${editing.position} của bạn` : ""}>
        <div className="sheet-form form">
          <NumberInput label="Số kg" value={editKg} onChange={setEditKg} decimal onEnter={saveEdit} />
          <FormError text={error} />
          <Button fullWidth size="large" onClick={saveEdit}>Lưu số kg</Button>
          <Button fullWidth size="large" variant="secondary" onClick={() => setRemoving(true)}>Xóa lồng này</Button>
        </div>
      </Sheet>

      <ConfirmSheet
        visible={removing}
        title={editing ? `Xóa lồng ${editing.position}?` : ""}
        message={editing ? `Lồng ${num(editing.cage.kg, "kg")} sẽ không còn trong số bạn cân; lồng ${editing.position} trống lại để cân lại. Số của HTX không đổi.` : ""}
        confirmText="Xóa lồng"
        danger
        onClose={() => setRemoving(false)}
        onConfirm={confirmRemove}
      />

      <ConfirmSheet
        visible={leaving}
        title={`Còn ${num(queue.pending.length, "lồng")} chưa lưu. Rời trang?`}
        message="Lồng đang lưu sẽ được gửi nốt ở nền. Lồng bị lỗi vẫn được giữ: mở lại phiếu cân này để gửi lại hoặc bỏ."
        confirmText="Rời trang"
        cancelText="Ở lại phiếu cân"
        onClose={() => setLeaving(false)}
        onConfirm={() => { setLeaving(false); navigate(-1); }}
      />
    </ManagePage>
  );
}
