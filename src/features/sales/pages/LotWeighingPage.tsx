import type { LotCage, LotWeighingSheet, PendingCage } from "@/features/sales/models/LotWeighing";
import { useState } from "react";
import { Button, Sheet, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { CageEntry } from "@/features/sales/components/CageEntry/CageEntry";
import { WeighingCompare } from "@/features/sales/components/WeighingCompare/WeighingCompare";
import { useCageQueue } from "@/features/sales/hooks/useCageQueue";
import {
  addCage, cageKg, completeWeighing, removeCage, updateCage, weighingSheet,
} from "@/features/sales/services/lotWeighingService";
import { kgGap } from "@/features/sales/utils/cageSlots";
import { lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

const KG_HINT = "Nhập số kg lớn hơn 0, tối đa 3 số sau dấu phẩy (ví dụ 48,5).";

/** "48,5" để điền lại ô sửa: dấu phẩy thập phân như người dùng gõ. */
const kgText = (kg: number) => String(kg).replace(".", ",");

/**
 * Phiếu cân của một lô (chốt 24/11/2026, OMTS-227): cân từng lồng, mỗi lồng lưu ngay lên server nên tắt app giữa chừng không mất số đã cân. Phiếu có đúng
 * Lồng 1 … `cageSlots` (số lồng đã đếm lúc thu); gõ kg rồi "Xong" để lưu và gõ lồng kế tiếp ngay, các lồng được lưu lần lượt ở nền. Cân xong bấm
 * "Hoàn tất" để lô lấy tổng kg các lồng; server quyết định kg cân của lô. Sửa hoặc xóa một lồng được cho tới khi lô đóng, rồi hoàn tất lại.
 * Lô của đơn một thương lái: thương lái cân cùng trên điện thoại của mình, hai cột đặt cạnh nhau theo số lồng. Số của HTX là số chính thức;
 * lệch thì HTX sửa lồng của mình. Sau khi hoàn tất, thương lái phải đồng ý số cân thì HTX mới lập được hóa đơn cho lô.
 */
export default function LotWeighingPage() {
  const { lotId = "" } = useParams();
  const sheet = useLoad(() => weighingSheet(lotId), [lotId]);
  const { busy, run } = useAction();
  const [error, setError] = useState("");
  // Mỗi lồng gõ vào có mã thao tác riêng, giữ nguyên khi gửi lại sau lỗi mạng để server không cân trùng.
  const queue = useCageQueue(
    (cage: PendingCage) => addCage(lotId, { kg: cage.kg, number: cage.number, clientOperationId: cage.operationId }),
    sheet.setData,
  );
  const [editing, setEditing] = useState<{ cage: LotCage; position: number } | null>(null);
  const [editKg, setEditKg] = useState("");
  const [removing, setRemoving] = useState(false);
  const [completing, setCompleting] = useState(false);

  const saveEdit = async () => {
    if (!editing) return;
    const value = cageKg(editKg);
    if (value === null) {
      setError(KG_HINT);
      return;
    }
    const saved = await run(() => updateCage(lotId, editing.cage.id, { kg: value }), `Đã sửa lồng ${editing.position}`);
    if (!saved) return;
    sheet.setData(saved);
    setEditing(null);
  };

  const confirmRemove = async () => {
    if (!editing) return;
    const saved = await run(() => removeCage(lotId, editing.cage.id), `Đã xóa lồng ${editing.position}`);
    if (!saved) return;
    sheet.setData(saved);
    setRemoving(false);
    setEditing(null);
  };

  /** Mở sửa một lồng của HTX (từ bảng đối chiếu, danh sách hoặc "Vừa cân"). */
  const pick = (current: LotWeighingSheet, cageId: string, number: number) => {
    const cage = current.cages.find((c) => c.id === cageId);
    if (!cage || busy) return;
    setEditing({ cage, position: number });
    setEditKg(kgText(cage.kg));
    setError("");
  };

  const complete = async (current: LotWeighingSheet) => {
    const done = await run(() => completeWeighing(lotId, { rowVersion: current.rowVersion }), `Đã hoàn tất phiếu cân lô ${current.lotCode}`);
    setCompleting(false);
    if (done) void sheet.reload();
  };

  return (
    <ManagePage title="Phiếu cân">
      <Loadable data={sheet.data} error={sheet.error} reload={() => void sheet.reload()}>
        {(data) => {
          const product = data.products[0];
          const saving = queue.pending.length;
          const completed = data.weighedKg !== null;
          const traderGap = data.traderName ? kgGap(data.cagesKg, data.traderCagesKg) : "";
          return (
            <>
              <Facts items={[
                ["Lô", data.lotCode],
                ["Đơn", data.orderCodes.length ? data.orderCodes.join(", ") : null],
                ["Thương lái", data.traderName],
                ["Loại hàu", product?.productName],
                ["Số lồng lúc thu", num(data.harvestedCages, "lồng")],
                ["Trạng thái", lotStatusLabel(data.statusId, data.status).text],
                ["Kg đã chốt", completed ? `${num(data.weighedKg, "kg")} (lúc ${dateTime(data.weighedAt)})` : null],
              ]} />

              <div className="card weighing-total">
                <p className="weighing-total__value">{num(data.cagesKg, "kg")}</p>
                <p className="weighing-total__meta">Đã cân {num(data.cages.length)} / {num(data.cageSlots, "lồng")}</p>
                {data.needsCompleting
                  ? <Badge text={completed ? "Có lồng đã sửa, chưa hoàn tất lại" : "Chưa hoàn tất"} tone="warning" />
                  : completed && <Badge text="Đã hoàn tất" tone="success" />}
                {data.traderName && (data.agreement
                  ? <Badge text={`${data.traderName} đã đồng ý ${num(data.agreement.agreedKg, "kg")} lúc ${dateTime(data.agreement.agreedAt)}`} tone="success" />
                  : data.needsAgreement && <Badge text={`Chờ ${data.traderName} đồng ý số cân`} tone="warning" />)}
              </div>

              {data.canEdit ? (
                <CageEntry
                  cageSlots={data.cageSlots}
                  cages={data.cages}
                  pending={queue.pending}
                  labelFor={(n) => `Số kg của lồng ${n}`}
                  onAdd={queue.add}
                  onRetry={queue.retry}
                  onDiscard={queue.discard}
                  onPick={busy ? undefined : (cage) => pick(data, cage.id, cage.number)}
                />
              ) : (
                <p className="form__intro">Lô đã đóng nên không cân thêm hay sửa lồng được nữa.</p>
              )}

              {data.traderName ? (
                <Section title={`Đối chiếu với thương lái ${data.traderName}`}>
                  <p className="form__hint">
                    Thương lái cân cùng trên điện thoại của mình. Số của HTX là số chính thức: lồng nào lệch thì cân lại và sửa lồng của HTX.
                    {data.canEdit ? " Bấm vào một dòng để sửa lồng của HTX." : ""}
                  </p>
                  <WeighingCompare cages={data.cages} traderCages={data.traderCages} cageSlots={data.cageSlots} cagesKg={data.cagesKg} traderCagesKg={data.traderCagesKg}
                    editable="cooperative" onPick={data.canEdit && !busy ? (cageId, number) => pick(data, cageId, number) : undefined} />
                </Section>
              ) : (
                <Section title="Các lồng đã cân">
                  {data.cages.length ? (
                    <Rows>
                      {[...data.cages].sort((a, b) => a.number - b.number).map((cage) => (
                        <Row key={cage.id} title={`Lồng ${cage.number}`} value={num(cage.kg, "kg")} meta={`cân lúc ${dateTime(cage.weighedAt)}`}
                          onClick={data.canEdit && !busy ? () => pick(data, cage.id, cage.number) : undefined} />
                      ))}
                    </Rows>
                  ) : (
                    <p className="form__hint">Chưa cân lồng nào. Đặt lồng lên cân rồi nhập số kg ở trên.</p>
                  )}
                </Section>
              )}

              {data.canEdit && data.needsCompleting && (
                <div className="button-stack">
                  {saving > 0 && <p className="form__hint">Còn {num(saving, "lồng")} chưa lưu xong. Đợi lưu xong, hoặc gửi lại hay bỏ lồng bị lỗi, rồi hoàn tất.</p>}
                  <Button fullWidth size="large" disabled={busy || saving > 0} onClick={() => setCompleting(true)}>Hoàn tất phiếu cân</Button>
                </div>
              )}

              <ConfirmSheet
                visible={completing}
                title="Hoàn tất phiếu cân?"
                message={`Lô ${data.lotCode}: ${num(data.cages.length, "lồng")}, tổng ${num(data.cagesKg, "kg")}. Số kg này sẽ là kg cân của lô để bán và lập hóa đơn.${
                  traderGap ? ` Thương lái ${data.traderName} cân được ${num(data.traderCagesKg, "kg")}, ${traderGap} so với HTX.` : ""}${
                  data.traderName ? ` Hoàn tất xong, ${data.traderName} cần đồng ý số cân thì mới lập được hóa đơn.` : ""}`}
                confirmText="Hoàn tất"
                busy={busy}
                onClose={() => setCompleting(false)}
                onConfirm={() => void complete(data)}
              />
            </>
          );
        }}
      </Loadable>

      <Sheet visible={editing !== null && !removing} onClose={() => setEditing(null)} autoHeight mask handler swipeToClose={!busy} title={editing ? `Sửa lồng ${editing.position}` : ""}>
        <div className="sheet-form form">
          <NumberInput label="Số kg" value={editKg} onChange={setEditKg} decimal disabled={busy} onEnter={() => void saveEdit()} />
          <FormError text={error} />
          <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void saveEdit()}>Lưu số kg</Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setRemoving(true)}>Xóa lồng này</Button>
        </div>
      </Sheet>

      <ConfirmSheet
        visible={removing}
        title={editing ? `Xóa lồng ${editing.position}?` : ""}
        message={editing ? `Lồng ${num(editing.cage.kg, "kg")} sẽ không còn trong phiếu cân; lồng ${editing.position} trống lại để cân lại. Sau khi xóa cần hoàn tất lại phiếu cân.` : ""}
        confirmText="Xóa lồng"
        danger
        busy={busy}
        onClose={() => setRemoving(false)}
        onConfirm={() => void confirmRemove()}
      />
    </ManagePage>
  );
}
