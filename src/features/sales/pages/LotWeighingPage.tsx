import type { LotCage, LotCageDispute, LotWeighingSheet, WeighingAnswer } from "@/features/sales/models/LotWeighing";
import { useState } from "react";
import { Button, Input, Sheet, useNavigate, useParams } from "zmp-ui";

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
import { cageKg, completeWeighing, weighingSheet } from "@/features/sales/services/lotWeighingService";
import { kgGap } from "@/features/sales/utils/cageSlots";
import { disputeAnswer, highlightedCages, openDisputes, traderClaimText } from "@/features/sales/utils/weighingDisputes";
import { lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

const KG_HINT = "Nhập số kg lớn hơn 0, tối đa 3 số sau dấu phẩy (ví dụ 48,5).";

/** "48,5" để điền lại ô sửa: dấu phẩy thập phân như người dùng gõ. */
const kgText = (kg: number) => String(kg).replace(".", ",");

/** Lý do giữ số tối đa bấy nhiêu ký tự, như server. */
const NOTE_MAX = 500;

/** Việc của lô có thương lái theo bước của số cân gửi qua lại (chốt 02/12/2026), bằng chữ. */
function stageBadge(data: LotWeighingSheet) {
  const trader = data.traderName;
  if (!trader) return null;
  if (data.agreement) return <Badge text={`${trader} đã đồng ý ${num(data.agreement.agreedKg, "kg")} lúc ${dateTime(data.agreement.agreedAt)}`} tone="success" />;
  if (data.stage === "AwaitingCooperative") {
    return <Badge text={`${trader} báo ${num(openDisputes(data).length, "lồng")} cân sai: cân lại hoặc giữ số rồi gửi lại`} tone="warning" />;
  }
  if (data.stage === "AwaitingTrader") return <Badge text={`Đã gửi ${trader}: chờ đồng ý hoặc báo lồng sai`} tone="warning" />;
  return null;
}

/**
 * Phiếu cân của một lô (chốt 24/11/2026, OMTS-227): cân từng lồng, mỗi lồng lưu ngay lên server nên tắt app giữa chừng không mất số đã cân. Phiếu có đúng
 * Lồng 1 … `cageSlots` (số lồng đã đếm lúc thu); gõ kg rồi "Xong" để lưu và gõ lồng kế tiếp ngay, các lồng được lưu lần lượt ở nền. Cân xong bấm
 * "Hoàn tất" để lô lấy tổng kg các lồng; server quyết định kg cân của lô. Sửa hoặc xóa một lồng được cho tới khi lô đóng, rồi hoàn tất lại.
 * Lô của đơn một thương lái: thương lái cân cùng trên điện thoại của mình, hai cột đặt cạnh nhau theo số lồng. Số của HTX là số chính thức;
 * lệch thì HTX sửa lồng của mình. Hoàn tất là gửi số cân cho thương lái (chốt 02/12/2026): thương lái đồng ý, hoặc báo lồng cân sai kèm số kg của mình
 * và ghi chú. Các lồng bị báo đổi màu, nằm trên cùng; HTX cân lại từng lồng hoặc giữ số kèm lý do rồi "Gửi lại", lặp tới khi thương lái đồng ý. Thương lái
 * chưa đồng ý thì HTX chưa lập được hóa đơn cho lô.
 * Lô của đơn từ yêu cầu mua chỉ cân được sau khi Chủ HTX nhận đơn (chốt 02/12/2026): trước đó phiếu cân báo yêu cầu nào đang chờ.
 */
export default function LotWeighingPage() {
  const { lotId = "" } = useParams();
  const sheet = useLoad(() => weighingSheet(lotId), [lotId]);
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [error, setError] = useState("");
  // Thêm, sửa, xóa lồng đều đi qua một hàng đợi theo thứ tự làm; mỗi thao tác có mã riêng, giữ nguyên khi gửi lại để server không cân trùng.
  const queue = useCageQueue("cooperative", lotId, { sheet: sheet.data, onSaved: sheet.setData, onStale: () => void sheet.reload() });
  const [leaving, setLeaving] = useState(false);
  const [editing, setEditing] = useState<{ cage: LotCage; position: number } | null>(null);
  const [editKg, setEditKg] = useState("");
  const [removing, setRemoving] = useState(false);
  const [completing, setCompleting] = useState(false);
  // Lý do giữ số của từng lồng bị báo sai, theo số lồng; gửi kèm khi gửi lại cho thương lái.
  const [keptNotes, setKeptNotes] = useState<Record<number, string>>({});
  const [keeping, setKeeping] = useState<LotCageDispute | null>(null);
  const [keepText, setKeepText] = useState("");
  const [keepError, setKeepError] = useState("");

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

  /** Mở sửa một lồng của HTX (từ bảng đối chiếu, danh sách hoặc "Vừa cân"). */
  const pick = (current: LotWeighingSheet, cageId: string, number: number) => {
    const cage = current.cages.find((c) => c.id === cageId);
    if (!cage) return;
    setEditing({ cage, position: number });
    setEditKg(kgText(cage.kg));
    setError("");
  };

  /** Lý do của các lồng bị báo sai còn chờ trả lời; lồng đã cân lại không bắt buộc lý do nên chỉ gửi khi có. */
  const answersOf = (current: LotWeighingSheet): WeighingAnswer[] =>
    openDisputes(current).map((d) => ({ cageNumber: d.cageNumber, note: keptNotes[d.cageNumber]?.trim() || null })).filter((a) => a.note !== null);

  const complete = async (current: LotWeighingSheet) => {
    const answering = current.stage === "AwaitingCooperative";
    const body = answering ? { rowVersion: current.rowVersion, answers: answersOf(current) } : { rowVersion: current.rowVersion };
    const done = await run(() => completeWeighing(lotId, body),
      answering ? `Đã gửi lại số cân lô ${current.lotCode} cho ${current.traderName ?? "thương lái"}`
        : current.traderName ? `Đã hoàn tất và gửi số cân lô ${current.lotCode} cho ${current.traderName}` : `Đã hoàn tất phiếu cân lô ${current.lotCode}`);
    setCompleting(false);
    if (done) {
      setKeptNotes({});
      void sheet.reload();
    }
  };

  const openKeep = (d: LotCageDispute) => {
    setKeeping(d);
    setKeepText(keptNotes[d.cageNumber] ?? "");
    setKeepError("");
  };

  const saveKeep = () => {
    if (!keeping) return;
    if (!keepText.trim()) {
      setKeepError("Ghi lý do giữ số để thương lái biết vì sao HTX không cân lại.");
      return;
    }
    setKeptNotes((notes) => ({ ...notes, [keeping.cageNumber]: keepText.trim() }));
    setKeeping(null);
  };

  const dropKeep = () => {
    if (!keeping) return;
    setKeptNotes((notes) => {
      const next = { ...notes };
      delete next[keeping.cageNumber];
      return next;
    });
    setKeeping(null);
  };

  return (
    <ManagePage title="Phiếu cân" onBack={back}>
      <Loadable data={sheet.data} error={sheet.error} reload={() => void sheet.reload()}>
        {(data) => {
          const product = data.products[0];
          const saving = queue.pending.length;
          const completed = data.weighedKg !== null;
          const traderGap = data.traderName ? kgGap(data.cagesKg, data.traderCagesKg) : "";
          const marks = highlightedCages(data, "cooperative");
          const answering = data.stage === "AwaitingCooperative";
          const open = openDisputes(data);
          const kgOf = (number: number) => data.cages.find((c) => c.number === number)?.kg ?? null;
          const states = open.map((d) => ({ d, state: disputeAnswer(d, kgOf(d.cageNumber), keptNotes[d.cageNumber] ?? "") }));
          const unresolved = states.filter((s) => s.state === "open").map((s) => s.d.cageNumber);
          const reweighed = states.filter((s) => s.state === "reweighed").length;
          const kept = states.filter((s) => s.state === "kept").length;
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
                {stageBadge(data)}
              </div>

              {answering && data.canEdit && (
                <Section title={`Lồng ${data.traderName ?? "thương lái"} báo cân sai${data.round ? ` (lần ${num(data.round)})` : ""}`}>
                  <p className="form__hint">Mỗi lồng: cân lại và sửa số, hoặc giữ số kèm lý do. Trả lời hết các lồng rồi bấm "Gửi lại".</p>
                  {states.map(({ d, state }) => {
                    const cage = data.cages.find((c) => c.number === d.cageNumber);
                    return (
                      <div key={d.id} className="weighing-dispute">
                        <p className="weighing-dispute__title">Lồng {d.cageNumber}</p>
                        <p className="weighing-dispute__text">HTX lúc báo: {num(d.cooperativeKg, "kg")} · {traderClaimText(d)}</p>
                        <div>
                          {state === "reweighed" && <Badge text={`Đã cân lại: ${num(cage?.kg, "kg")}`} tone="success" />}
                          {state === "kept" && <Badge text={`Giữ số: ${keptNotes[d.cageNumber]}`} tone="neutral" />}
                          {state === "open" && <Badge text={cage ? "Chưa trả lời" : "Lồng đã bị xóa: cân lại lồng này ở ô cân phía trên"} tone="warning" />}
                        </div>
                        <div className="weighing-dispute__actions">
                          <Button size="large" variant="secondary" disabled={!cage || busy} onClick={() => cage && pick(data, cage.id, cage.number)}>Cân lại</Button>
                          <Button size="large" variant="secondary" disabled={!cage || state === "reweighed" || busy} onClick={() => openKeep(d)}>Giữ số</Button>
                        </div>
                      </div>
                    );
                  })}
                  <div className="button-stack">
                    {unresolved.length > 0 && <p className="form__hint">Còn lồng {unresolved.join(", ")} chưa cân lại hay ghi lý do giữ số.</p>}
                    {saving > 0 && <p className="form__hint">Còn {num(saving, "lồng")} chưa lưu xong. Đợi lưu xong, hoặc gửi lại hay bỏ lồng bị lỗi, rồi gửi lại.</p>}
                    <Button fullWidth size="large" disabled={busy || saving > 0 || unresolved.length > 0} onClick={() => setCompleting(true)}>
                      Gửi lại cho {data.traderName ?? "thương lái"}
                    </Button>
                  </div>
                </Section>
              )}

              {data.canEdit ? (
                <CageEntry
                  cageSlots={data.cageSlots}
                  cages={data.cages}
                  pending={queue.pending}
                  labelFor={(n) => `Số kg của lồng ${n}`}
                  onAdd={queue.add}
                  onRetry={queue.retry}
                  onDiscard={queue.discard}
                  onPick={(cage) => pick(data, cage.id, cage.number)}
                />
              ) : data.awaitingRequestCode ? (
                <div className="card form" role="status">
                  <div><Badge text="Chưa nhận đơn" tone="warning" /></div>
                  <p className="block__title">Chưa cân được lô này</p>
                  <p className="form__hint">
                    Yêu cầu mua {data.awaitingRequestCode} chưa được nhận đơn. Chủ HTX mở Yêu cầu mua, bấm Nhận đơn rồi mới cân. Nhận đơn xong, mở lại phiếu cân này.
                  </p>
                </div>
              ) : (
                <p className="form__intro">Lô đã đóng nên không cân thêm hay sửa lồng được nữa.</p>
              )}

              {data.traderName ? (
                <Section title={`Đối chiếu với thương lái ${data.traderName}`}>
                  <p className="form__hint">
                    Thương lái cân cùng trên điện thoại của mình. Số của HTX là số chính thức: lồng nào lệch thì cân lại và sửa lồng của HTX.
                    {data.canEdit ? " Bấm vào một dòng để sửa lồng của HTX." : ""}
                    {marks.size > 0 ? " Lồng thương lái báo sai nằm trên cùng, nền xanh." : ""}
                  </p>
                  <WeighingCompare cages={data.cages} traderCages={data.traderCages} cageSlots={data.cageSlots} cagesKg={data.cagesKg} traderCagesKg={data.traderCagesKg}
                    editable="cooperative" onPick={data.canEdit ? (cageId, number) => pick(data, cageId, number) : undefined} highlights={marks} />
                </Section>
              ) : (
                <Section title="Các lồng đã cân">
                  {data.cages.length ? (
                    <Rows>
                      {[...data.cages].sort((a, b) => a.number - b.number).map((cage) => (
                        <Row key={cage.id} title={`Lồng ${cage.number}`} value={num(cage.kg, "kg")} meta={`cân lúc ${dateTime(cage.weighedAt)}`}
                          onClick={data.canEdit ? () => pick(data, cage.id, cage.number) : undefined} />
                      ))}
                    </Rows>
                  ) : (
                    <p className="form__hint">Chưa cân lồng nào. Đặt lồng lên cân rồi nhập số kg ở trên.</p>
                  )}
                </Section>
              )}

              {data.canEdit && data.needsCompleting && !answering && (
                <div className="button-stack">
                  {saving > 0 && <p className="form__hint">Còn {num(saving, "lồng")} chưa lưu xong. Đợi lưu xong, hoặc gửi lại hay bỏ lồng bị lỗi, rồi hoàn tất.</p>}
                  <Button fullWidth size="large" disabled={busy || saving > 0} onClick={() => setCompleting(true)}>
                    {data.traderName ? `Hoàn tất và gửi cho ${data.traderName}` : "Hoàn tất phiếu cân"}
                  </Button>
                </div>
              )}

              <ConfirmSheet
                visible={completing}
                title={answering ? `Gửi lại cho ${data.traderName ?? "thương lái"}?` : data.traderName ? `Hoàn tất và gửi cho ${data.traderName}?` : "Hoàn tất phiếu cân?"}
                message={answering
                  ? `Lô ${data.lotCode}: ${num(reweighed, "lồng")} cân lại, ${num(kept, "lồng")} giữ số kèm lý do; tổng ${num(data.cagesKg, "kg")}. ${
                    data.traderName ?? "Thương lái"} sẽ xem lại rồi đồng ý hoặc báo tiếp.`
                  : `Lô ${data.lotCode}: ${num(data.cages.length, "lồng")}, tổng ${num(data.cagesKg, "kg")}. Số kg này sẽ là kg cân của lô để bán và lập hóa đơn.${
                    traderGap ? ` Thương lái ${data.traderName} cân được ${num(data.traderCagesKg, "kg")}, ${traderGap} so với HTX.` : ""}${
                    data.traderName ? ` Số cân được gửi cho ${data.traderName}: thương lái đồng ý thì mới lập được hóa đơn, hoặc báo lồng cân sai để HTX cân lại.` : ""}`}
                confirmText={answering ? "Gửi lại" : data.traderName ? "Hoàn tất và gửi" : "Hoàn tất"}
                busy={busy}
                onClose={() => setCompleting(false)}
                onConfirm={() => void complete(data)}
              />
            </>
          );
        }}
      </Loadable>

      <Sheet visible={keeping !== null} onClose={() => setKeeping(null)} autoHeight mask handler swipeToClose title={keeping ? `Giữ số lồng ${keeping.cageNumber}` : ""}>
        <div className="sheet-form form">
          {keeping && <p className="form__hint">HTX giữ {num(keeping.cooperativeKg, "kg")}. {traderClaimText(keeping)}.</p>}
          <Input.TextArea label="Lý do giữ số (bắt buộc)" value={keepText} maxLength={NOTE_MAX} showCount
            onChange={(e) => { setKeepText(e.target.value); setKeepError(""); }} />
          <FormError text={keepError} />
          <Button fullWidth size="large" onClick={saveKeep}>Lưu lý do</Button>
          {keeping && keptNotes[keeping.cageNumber] !== undefined && (
            <Button fullWidth size="large" variant="secondary" onClick={dropKeep}>Bỏ giữ số</Button>
          )}
        </div>
      </Sheet>

      <Sheet visible={editing !== null && !removing} onClose={() => setEditing(null)} autoHeight mask handler swipeToClose title={editing ? `Sửa lồng ${editing.position}` : ""}>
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
        message={editing ? `Lồng ${num(editing.cage.kg, "kg")} sẽ không còn trong phiếu cân; lồng ${editing.position} trống lại để cân lại. Sau khi xóa cần hoàn tất lại phiếu cân.` : ""}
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
