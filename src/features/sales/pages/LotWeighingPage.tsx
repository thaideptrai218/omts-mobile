import type { LotCageDispute, LotWeighingSheet, WeighingAnswer } from "@/features/sales/models/LotWeighing";
import { useMemo, useState } from "react";
import { Button, Input, Sheet, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { CageGrid } from "@/features/sales/components/CageGrid/CageGrid";
import { useCageGrid } from "@/features/sales/hooks/useCageGrid";
import { useCageQueue } from "@/features/sales/hooks/useCageQueue";
import { useKeptNotes } from "@/features/sales/hooks/useKeptNotes";
import { useSheetRefresh } from "@/features/sales/hooks/useSheetRefresh";
import { completeWeighing, weighingSheet } from "@/features/sales/services/lotWeighingService";
import { cageGap, gapText, kgGap } from "@/features/sales/utils/cageSlots";
import { answerStateText, disputeAnswer, highlightedCages, keepLabel, openDisputes, reportedKgText, traderClaimText } from "@/features/sales/utils/weighingDisputes";
import { isLotClosed, lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

/** Lý do không đổi số tối đa bấy nhiêu ký tự, như server. */
const NOTE_MAX = 500;

/** Số kg của HTX ở một lồng; null khi lồng không có trên phiếu. */
const kgOf = (sheet: LotWeighingSheet, number: number) => sheet.cages.find((c) => c.number === number)?.kg ?? null;

/** Việc của lô có thương lái theo bước của số cân gửi qua lại (chốt 02/12/2026), bằng chữ. */
function stageBadge(data: LotWeighingSheet) {
  const trader = data.traderName;
  if (!trader) return null;
  if (data.agreement) return <Badge text={`${trader} đã đồng ý ${num(data.agreement.agreedKg, "kg")} lúc ${dateTime(data.agreement.agreedAt)}`} tone="success" />;
  if (data.stage === "AwaitingCooperative") {
    return <Badge text={`${trader} báo ${num(openDisputes(data).length, "lồng")} cân sai: trả lời từng lồng rồi gửi lại`} tone="warning" />;
  }
  if (data.stage === "AwaitingTrader") return <Badge text={`Đã gửi ${trader}: chờ đồng ý hoặc báo lồng sai`} tone="warning" />;
  return null;
}

/**
 * Phiếu cân của một lô (chốt 24/11/2026, OMTS-227): cân từng lồng, mỗi lồng lưu ngay lên server nên tắt app giữa chừng không mất số đã cân. Phiếu mở sẵn ô của
 * mọi lồng thực tế đã thu (`cageSlots`, nhập lúc ghi nhận thu hoạch, không phải số lồng trong đơn), gõ thẳng vào ô; các lồng được lưu lần lượt ở nền. Cân thiếu hay thừa
 * lồng so với số đã thu vẫn hoàn tất được (chốt 02/12/2026), nhưng luôn báo thiếu, thừa lồng nào. Cân xong bấm
 * "Hoàn tất" để lô lấy tổng kg các lồng; server quyết định kg cân của lô. Sửa hoặc xóa một lồng được cho tới khi lô đóng, rồi hoàn tất lại.
 * Lô của đơn một thương lái: thương lái cân cùng trên điện thoại của mình, hai cột đặt cạnh nhau theo số lồng và tự cập nhật. Số của HTX là số chính thức;
 * lệch thì HTX sửa lồng của mình. Hoàn tất là gửi số cân cho thương lái (chốt 02/12/2026): thương lái đồng ý, hoặc báo lồng cân sai kèm số kg của mình
 * và ghi chú, kể cả lồng HTX bỏ trống. Các lồng bị báo đổi màu, nằm trên cùng; HTX cân lại từng lồng hoặc ghi lý do rồi "Gửi lại", lặp tới khi thương lái đồng ý. Thương lái
 * chưa đồng ý thì HTX chưa lập được hóa đơn cho lô.
 * Lô của đơn từ yêu cầu mua chỉ cân được sau khi Chủ HTX nhận đơn (chốt 02/12/2026): trước đó phiếu cân báo yêu cầu nào đang chờ.
 */
export default function LotWeighingPage() {
  const { lotId = "" } = useParams();
  const sheet = useLoad(() => weighingSheet(lotId), [lotId]);
  const navigate = useNavigate();
  const { busy, run } = useAction();
  // Thêm, sửa, xóa lồng đều đi qua một hàng đợi theo thứ tự làm; mỗi thao tác có mã riêng, giữ nguyên khi gửi lại để server không cân trùng.
  const queue = useCageQueue("cooperative", lotId, { onSaved: sheet.setData, onStale: () => void sheet.reload() });
  const marks = useMemo(() => (sheet.data ? highlightedCages(sheet.data, "cooperative") : new Map<number, string>()), [sheet.data]);
  const grid = useCageGrid({ side: "cooperative", sheet: sheet.data, queue, marks });
  const [leaving, setLeaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  // Lý do giữ số, không cân, bỏ lồng của từng lồng bị báo sai; gửi kèm khi gửi lại cho thương lái.
  const kept = useKeptNotes(lotId, sheet.data?.round ?? null);
  const [keeping, setKeeping] = useState<LotCageDispute | null>(null);
  const [keepText, setKeepText] = useState("");
  const [keepError, setKeepError] = useState("");
  const saving = queue.pending.length;

  useSheetRefresh({
    sheet: sheet.data,
    load: () => weighingSheet(lotId),
    apply: sheet.setData,
    blocked: busy || completing || keeping !== null || grid.removing !== null || queue.pending.some((p) => p.status === "saving"),
    stopped: sheet.data !== null && isLotClosed(sheet.data.statusId),
  });

  const back = () => (saving > 0 || grid.unsaved.length > 0 ? setLeaving(true) : navigate(-1));

  /** Mở bước xác nhận, sau khi các ô đang gõ dở đã được đưa đi lưu. */
  const askComplete = () => {
    if (grid.flush() && grid.unsaved.length === 0) setCompleting(true);
  };

  /** Lý do của các lồng HTX giữ số, không cân hay bỏ; lồng đã cân lại thì số mới đã là câu trả lời. */
  const answersOf = (current: LotWeighingSheet): WeighingAnswer[] =>
    openDisputes(current)
      .filter((d) => disputeAnswer(d, kgOf(current, d.cageNumber), kept.notes[d.cageNumber] ?? "") === "kept")
      .map((d) => ({ cageNumber: d.cageNumber, note: kept.notes[d.cageNumber] }));

  const complete = async (current: LotWeighingSheet) => {
    const answering = current.stage === "AwaitingCooperative";
    const body = answering ? { rowVersion: current.rowVersion, answers: answersOf(current) } : { rowVersion: current.rowVersion };
    const done = await run(() => completeWeighing(lotId, body),
      answering ? `Đã gửi lại số cân lô ${current.lotCode} cho ${current.traderName ?? "thương lái"}`
        : current.traderName ? `Đã hoàn tất và gửi số cân lô ${current.lotCode} cho ${current.traderName}` : `Đã hoàn tất phiếu cân lô ${current.lotCode}`);
    setCompleting(false);
    if (done) kept.drop();
    // Lỗi cũng đọc lại: thường là thương lái vừa đồng ý hoặc máy khác vừa sửa phiếu.
    void sheet.reload();
  };

  const openKeep = (d: LotCageDispute) => {
    setKeeping(d);
    setKeepText(kept.notes[d.cageNumber] ?? "");
    setKeepError("");
  };

  const saveKeep = () => {
    if (!keeping) return;
    if (!keepText.trim()) {
      setKeepError("Ghi lý do để thương lái biết vì sao HTX không đổi số.");
      return;
    }
    kept.keep(keeping.cageNumber, keepText);
    setKeeping(null);
  };

  const dropKeep = () => {
    if (keeping) kept.keep(keeping.cageNumber, "");
    setKeeping(null);
  };

  const keepTitle = keeping ? keepLabel(keeping, sheet.data ? kgOf(sheet.data, keeping.cageNumber) : null) : "";

  return (
    <ManagePage title="Phiếu cân" onBack={back}>
      <Loadable data={sheet.data} error={sheet.error} reload={() => void sheet.reload()}>
        {(data) => {
          const product = data.products[0];
          const completed = data.weighedKg !== null;
          const traderGap = data.traderName && data.traderCages.length > 0 ? kgGap(data.cagesKg, data.traderCagesKg) : "";
          const answering = data.stage === "AwaitingCooperative";
          const open = openDisputes(data);
          const states = open.map((d) => {
            const kg = kgOf(data, d.cageNumber);
            const note = kept.notes[d.cageNumber] ?? "";
            return { d, kg, note, state: disputeAnswer(d, kg, note) };
          });
          const unresolved = states.filter((s) => s.state === "open").map((s) => s.d.cageNumber);
          const reweighed = states.filter((s) => s.state === "reweighed").length;
          const keptCount = states.filter((s) => s.state === "kept").length;
          const gap = cageGap(data.cages, data.cageSlots);
          const warning = gapText(gap);
          // Đang cân dở thì lồng chưa cân là bình thường: chỉ báo lồng thừa, còn thiếu thì hiện số đã cân / số đã thu.
          const shownWarning = completed ? warning : gapText({ missing: [], extra: gap.extra });
          const notSaved = saving > 0
            ? `Còn ${num(saving, "lồng")} chưa lưu xong. Đợi lưu xong, hoặc gửi lại hay bỏ lồng bị lỗi.`
            : grid.unsaved.length > 0 ? `Còn ô đang gõ chưa lưu: lồng ${grid.unsaved.join(", ")}.` : "";
          return (
            <>
              <Facts items={[
                ["Lô", data.lotCode],
                ["Đơn", data.orderCodes.length ? data.orderCodes.join(", ") : null],
                ["Thương lái", data.traderName],
                ["Loại hàu", product?.productName],
                ["Thực tế đã thu", num(data.harvestedCages, "lồng")],
                ["Trạng thái", lotStatusLabel(data.statusId, data.status).text],
                ["Kg đã chốt", completed ? `${num(data.weighedKg, "kg")} (lúc ${dateTime(data.weighedAt)})` : null],
              ]} />

              <div className="card weighing-total">
                <p className="weighing-total__value">{num(data.cagesKg, "kg")}</p>
                <p className="weighing-total__meta">Đã cân {num(data.cages.length)} / {num(data.cageSlots, "lồng đã thu")}</p>
                {shownWarning && <p className="weighing-total__warning">{shownWarning}</p>}
                {data.needsCompleting
                  ? <Badge text={completed ? "Có lồng đã sửa, chưa hoàn tất lại" : "Chưa hoàn tất"} tone="warning" />
                  : completed && <Badge text="Đã hoàn tất" tone="success" />}
                {stageBadge(data)}
              </div>

              {answering && data.canEdit && (
                <Section title={`Lồng ${data.traderName ?? "thương lái"} báo cân sai${data.round ? ` (lần ${num(data.round)})` : ""}`}>
                  <p className="form__hint">Mỗi lồng: cân lại rồi sửa số ở ô của lồng, hoặc ghi lý do không đổi số. Trả lời hết các lồng rồi bấm "Gửi lại".</p>
                  {states.map(({ d, kg, note, state }) => (
                    <div key={d.id} className="weighing-dispute">
                      <p className="weighing-dispute__title">Lồng {d.cageNumber}</p>
                      <p className="weighing-dispute__text">HTX lúc báo: {reportedKgText(d)} · {traderClaimText(d)}</p>
                      <div><Badge text={answerStateText(d, kg, note)} tone={state === "reweighed" ? "success" : state === "kept" ? "neutral" : "warning"} /></div>
                      <div className="weighing-dispute__actions">
                        <Button size="large" variant="secondary" disabled={busy} onClick={() => grid.focus(d.cageNumber)}>{kg !== null ? "Cân lại" : "Cân lồng này"}</Button>
                        <Button size="large" variant="secondary" disabled={state === "reweighed" || busy} onClick={() => openKeep(d)}>{keepLabel(d, kg)}</Button>
                      </div>
                    </div>
                  ))}
                  <div className="button-stack">
                    {unresolved.length > 0 && <p className="form__hint">Còn lồng {unresolved.join(", ")} chưa cân lại hay ghi lý do.</p>}
                    {notSaved && <p className="form__hint">{notSaved}</p>}
                    <Button fullWidth size="large" disabled={busy || saving > 0 || unresolved.length > 0} onClick={askComplete}>
                      Gửi lại cho {data.traderName ?? "thương lái"}
                    </Button>
                  </div>
                </Section>
              )}

              {!data.canEdit && (data.awaitingRequestCode ? (
                <div className="card form" role="status">
                  <div><Badge text="Chưa nhận đơn" tone="warning" /></div>
                  <p className="block__title">Chưa cân được lô này</p>
                  <p className="form__hint">
                    Yêu cầu mua {data.awaitingRequestCode} chưa được nhận đơn. Chủ HTX mở Yêu cầu mua, bấm Nhận đơn thì phiếu cân này tự mở để cân.
                  </p>
                </div>
              ) : (
                <p className="form__intro">Lô đã đóng nên không cân thêm hay sửa lồng được nữa.</p>
              ))}

              <Section title={data.canEdit ? "Cân từng lồng" : "Các lồng"}>
                {data.canEdit && (
                  <p className="form__hint">
                    Gõ số kg vào ô của từng lồng, chạm ô kế tiếp là tự lưu. Xóa trắng một ô đã lưu để xóa lồng.
                    {data.traderName ? ` Số của ${data.traderName} tự cập nhật ở cột bên; số của HTX là số chính thức.` : ""}
                    {marks.size > 0 ? " Lồng thương lái báo sai nằm trên cùng, nền xanh." : ""}
                  </p>
                )}
                <CageGrid grid={grid} sheet={data} pending={queue.pending} canEdit={data.canEdit} onRetry={queue.retry} onDiscard={queue.discard} />
              </Section>

              {data.canEdit && data.needsCompleting && !answering && (
                <div className="button-stack">
                  {warning && <p className="weighing-total__warning">{warning} so với số đã thu.</p>}
                  {notSaved && <p className="form__hint">{notSaved}</p>}
                  <Button fullWidth size="large" disabled={busy || saving > 0} onClick={askComplete}>
                    {data.traderName ? `Hoàn tất và gửi cho ${data.traderName}` : "Hoàn tất phiếu cân"}
                  </Button>
                </div>
              )}

              <ConfirmSheet
                visible={completing}
                title={answering ? `Gửi lại cho ${data.traderName ?? "thương lái"}?` : data.traderName ? `Hoàn tất và gửi cho ${data.traderName}?` : "Hoàn tất phiếu cân?"}
                message={<>
                  {warning && <p className="weighing-total__warning">{warning} so với {num(data.cageSlots, "lồng")} thực tế đã thu. Kiểm tra lại trước khi gửi.</p>}
                  <p>{answering
                  ? `Lô ${data.lotCode}: ${num(reweighed, "lồng")} cân lại, ${num(keptCount, "lồng")} không đổi số kèm lý do; tổng ${num(data.cagesKg, "kg")}. ${
                    data.traderName ?? "Thương lái"} sẽ xem lại rồi đồng ý hoặc báo tiếp.`
                  : `Lô ${data.lotCode}: ${num(data.cages.length, "lồng")}, tổng ${num(data.cagesKg, "kg")}. Số kg này sẽ là kg cân của lô để bán và lập hóa đơn.${
                    traderGap ? ` Thương lái ${data.traderName} cân được ${num(data.traderCagesKg, "kg")}, ${traderGap} so với HTX.` : ""}${
                    data.traderName ? ` Số cân được gửi cho ${data.traderName}: thương lái đồng ý thì mới lập được hóa đơn, hoặc báo lồng cân sai để HTX cân lại.` : ""}`}</p>
                </>}
                confirmText={answering ? "Gửi lại" : data.traderName ? "Hoàn tất và gửi" : "Hoàn tất"}
                busy={busy}
                onClose={() => setCompleting(false)}
                onConfirm={() => void complete(data)}
              />
            </>
          );
        }}
      </Loadable>

      <Sheet visible={keeping !== null} onClose={() => setKeeping(null)} autoHeight mask handler swipeToClose title={keeping ? `${keepTitle}: lồng ${keeping.cageNumber}` : ""}>
        <div className="sheet-form form">
          {keeping && <p className="form__hint">HTX lúc báo: {reportedKgText(keeping)}. {traderClaimText(keeping)}.</p>}
          <Input.TextArea label="Lý do (bắt buộc)" value={keepText} maxLength={NOTE_MAX} showCount
            onChange={(e) => { setKeepText(e.target.value); setKeepError(""); }} />
          <FormError text={keepError} />
          <Button fullWidth size="large" onClick={saveKeep}>Lưu lý do</Button>
          {keeping && kept.notes[keeping.cageNumber] !== undefined && (
            <Button fullWidth size="large" variant="secondary" onClick={dropKeep}>Xóa lý do</Button>
          )}
        </div>
      </Sheet>

      <ConfirmSheet
        visible={leaving}
        title={`Còn ${num(saving + grid.unsaved.length, "lồng")} chưa lưu. Rời trang?`}
        message={`${saving > 0 ? "Lồng đang lưu sẽ được gửi nốt ở nền. Lồng bị lỗi vẫn được giữ: mở lại phiếu cân này để gửi lại hoặc bỏ. " : ""}${
          grid.unsaved.length > 0 ? `Số đang gõ dở ở lồng ${grid.unsaved.join(", ")} sẽ mất.` : ""}`}
        confirmText="Rời trang"
        cancelText="Ở lại phiếu cân"
        onClose={() => setLeaving(false)}
        onConfirm={() => { setLeaving(false); navigate(-1); }}
      />
    </ManagePage>
  );
}
