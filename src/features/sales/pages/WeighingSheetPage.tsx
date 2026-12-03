import type { LotCageDispute, WeighingAnswer, WeighingSheetRow, WeighingSheetView } from "@/features/sales/models/LotWeighing";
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
import { MoveCageSheet } from "@/features/sales/components/MoveCageSheet/MoveCageSheet";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { SheetOrderActions } from "@/features/sales/components/SheetOrderActions/SheetOrderActions";
import { WeighingClosing } from "@/features/sales/components/WeighingClosing/WeighingClosing";
import { useCageGrid } from "@/features/sales/hooks/useCageGrid";
import { useCageQueue } from "@/features/sales/hooks/useCageQueue";
import { useKeptNotes } from "@/features/sales/hooks/useKeptNotes";
import { useSheetRefresh } from "@/features/sales/hooks/useSheetRefresh";
import { completeWeighing, moveCage, sheetScreen } from "@/features/sales/services/lotWeighingService";
import { blankNumbers, cagesText, kgGap } from "@/features/sales/utils/cageSlots";
import { needsClosing } from "@/features/sales/utils/weighingClosing";
import { answerStateText, disputeAnswer, highlightedCages, keepLabel, openDisputes, reportedKgText, traderClaimText } from "@/features/sales/utils/weighingDisputes";
import { isLotClosed, lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { askedCages, lotCagesText, lotWeighedCages, moveTargets, sheetCustomer, sheetSlots } from "@/features/sales/utils/weighingSheets";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

/** Lý do không đổi số tối đa bấy nhiêu ký tự, như server. */
const NOTE_MAX = 500;

/** Số kg của HTX ở một lồng; null khi lồng không có trên phiếu (hoặc số đang bị ẩn). */
const kgOf = (sheet: WeighingSheetView, number: number) => sheet.cages.find((c) => c.number === number)?.kg ?? null;

/** Việc của phiếu có thương lái theo bước của số cân gửi qua lại (chốt 02/12/2026), bằng chữ. */
function stageBadge(data: WeighingSheetView) {
  const trader = data.traderName;
  if (!trader) return null;
  if (data.closure) return <Badge text={`Đã chốt${data.closure.onBehalfReason ? " hộ" : ""} lúc ${dateTime(data.closure.closedAt)}`} tone="success" />;
  if (data.agreement) {
    const agreed = `${trader} đã đồng ý ${num(data.agreement.agreedKg, "kg")} lúc ${dateTime(data.agreement.agreedAt)}`;
    return needsClosing(data) ? <Badge text={`${agreed}: chờ bạn chốt phiếu`} tone="warning" /> : <Badge text={agreed} tone="success" />;
  }
  if (data.stage === "AwaitingCooperative") {
    return <Badge text={`${trader} báo ${num(openDisputes(data).length, "lồng")} cân sai: trả lời từng lồng rồi gửi lại`} tone="warning" />;
  }
  if (data.stage === "AwaitingTrader") {
    return <Badge text={needsClosing(data) ? `Đã gửi ${trader}: chờ khớp từng lồng rồi đồng ý` : `Đã gửi ${trader}: chờ đồng ý hoặc báo lồng sai`} tone="warning" />;
  }
  return null;
}

/** Vì sao phiếu không cân được nữa; lô chờ nhận đơn có khung riêng. */
function closedText(data: WeighingSheetView): string {
  if (data.invoiced) return "Phiếu cân đã có hóa đơn nên không thay đổi được.";
  if (data.closure) return "Phiếu cân đã chốt nên chỉ để xem. Cần sửa lồng, chuyển lồng hay đổi đơn thì mở lại phiếu.";
  if (isLotClosed(data.statusId)) return "Lô đã đóng nên không cân thêm hay sửa lồng được nữa.";
  return "Bạn chỉ xem được phiếu cân này.";
}

/**
 * Một phiếu cân của lô (chốt 03/12/2026, OMTS-223): cân từng lồng, mỗi lồng lưu ngay lên server nên tắt app giữa chừng không mất số đã cân. Phiếu mở sẵn số ô theo đơn của phiếu
 * (xem `sheetSlots`), gõ thẳng vào ô; các lồng được lưu lần lượt ở nền. Mọi phiếu của lô cộng lại không cân quá số lồng đã thu: đủ rồi thì ô trống khóa lại, cân nhầm thì xóa hoặc chuyển lồng.
 * Cân xong bấm "Hoàn tất" để phiếu lấy tổng kg các lồng; server quyết định kg cân. Sửa, xóa, chuyển lồng được cho tới khi phiếu có hóa đơn hoặc lô đóng, rồi hoàn tất lại.
 * Phiếu của đơn có thương lái: thương lái cân cùng trên điện thoại của mình, hai cột đặt cạnh nhau theo số lồng và tự cập nhật. Hai bên phải khớp từng lồng
 * (chốt 03/12/2026, xem `weighingClosing`); ai nhập sai thì sửa lồng của mình. Hoàn tất là gửi số cân cho thương lái (chốt 02/12/2026): thương lái đồng ý, hoặc báo lồng cân sai kèm số kg của mình
 * và ghi chú. Các lồng bị báo đổi màu, nằm trên cùng; HTX cân lại từng lồng hoặc ghi lý do rồi "Gửi lại", lặp tới khi thương lái đồng ý. Đồng ý rồi
 * Chủ HTX chốt phiếu thì mới lập được hóa đơn; không khớp được thì chốt hộ kèm lý do. Phiếu cân chỉ Chủ HTX và thương lái của phiếu xem được.
 * Phiếu của đơn từ yêu cầu mua chỉ cân được sau khi Chủ HTX nhận đơn (chốt 02/12/2026): trước đó phiếu cân báo yêu cầu nào đang chờ.
 */
export default function WeighingSheetPage() {
  return <SalesGate mode="owner"><SheetScreenView /></SalesGate>;
}

function SheetScreenView() {
  const { lotId = "", sheetId = "" } = useParams();
  const screen = useLoad(() => sheetScreen(lotId, sheetId), [lotId, sheetId]);
  const sheet = screen.data?.sheet ?? null;
  const lot = screen.data?.lot ?? null;
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const reload = () => void screen.reload();
  // Server trả phiếu đang giữ lồng: lồng vừa được chuyển đi ở máy khác thì đó là phiếu khác, không hiện đè lên phiếu này.
  const showSheet = (next: WeighingSheetView) => {
    if (next.sheetId === sheetId) screen.setData((current) => current && { ...current, sheet: next });
    else reload();
  };
  // Thêm, sửa, xóa lồng đều đi qua một hàng đợi theo thứ tự làm; mỗi thao tác có mã riêng, giữ nguyên khi gửi lại để server không cân trùng.
  const queue = useCageQueue("cooperative", lotId, sheetId, { onSaved: showSheet, onStale: reload });
  const marks = useMemo(() => (sheet ? highlightedCages(sheet, "cooperative") : new Map<number, string>()), [sheet]);
  const adding = queue.pending.filter((p) => p.kind === "add" && (p.status === "saving" || p.uncertain)).length;
  const lotWeighed = sheet && lot ? lotWeighedCages(lot, sheetId, sheet.cages.length + adding) : 0;
  const lotLeft = lot ? Math.max(0, lot.harvestedCages - lotWeighed) : 0;
  const slots = sheet ? sheetSlots(sheet, lot) : 0;
  const grid = useCageGrid({ side: "cooperative", sheet, slots, full: lot !== null && lotLeft === 0, editable: !sheet || sheet.canEdit, queue, marks });
  const [leaving, setLeaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [moving, setMoving] = useState(false);
  const [changingOrder, setChangingOrder] = useState(false);
  const [closing, setClosing] = useState(false);
  // Lý do giữ số, không cân, bỏ lồng của từng lồng bị báo sai; gửi kèm khi gửi lại cho thương lái.
  const kept = useKeptNotes(sheetId, sheet?.round ?? null);
  const [keeping, setKeeping] = useState<LotCageDispute | null>(null);
  const [keepText, setKeepText] = useState("");
  const [keepError, setKeepError] = useState("");
  const saving = queue.pending.length;

  useSheetRefresh({
    data: screen.data,
    load: () => sheetScreen(lotId, sheetId),
    apply: screen.setData,
    blocked: busy || completing || moving || changingOrder || closing || keeping !== null || grid.removing !== null || queue.pending.some((p) => p.status === "saving"),
    stopped: sheet !== null && isLotClosed(sheet.statusId),
    onGone: () => { screen.setData(null); reload(); },
  });

  const back = () => (saving > 0 || grid.unsaved.length > 0 ? setLeaving(true) : navigate(-1));

  /** Các ô đang gõ dở đã được đưa đi lưu hết. */
  const allSaved = () => grid.flush() && grid.unsaved.length === 0;

  /** Mở bước xác nhận, sau khi các ô đang gõ dở đã được đưa đi lưu. */
  const askComplete = () => {
    if (allSaved()) setCompleting(true);
  };

  /** Lý do của các lồng HTX giữ số, không cân hay bỏ; lồng đã cân lại thì số mới đã là câu trả lời. */
  const answersOf = (current: WeighingSheetView): WeighingAnswer[] =>
    openDisputes(current)
      .filter((d) => disputeAnswer(d, kgOf(current, d.cageNumber), kept.notes[d.cageNumber] ?? "") === "kept")
      .map((d) => ({ cageNumber: d.cageNumber, note: kept.notes[d.cageNumber] }));

  const complete = async (current: WeighingSheetView) => {
    const answering = current.stage === "AwaitingCooperative";
    const body = answering ? { rowVersion: current.rowVersion, answers: answersOf(current) } : { rowVersion: current.rowVersion };
    const done = await run(() => completeWeighing(lotId, sheetId, body),
      answering ? `Đã gửi lại số cân phiếu ${current.sheetCode} cho ${current.traderName ?? "thương lái"}`
        : current.traderName ? `Đã hoàn tất và gửi số cân phiếu ${current.sheetCode} cho ${current.traderName}` : `Đã hoàn tất phiếu cân ${current.sheetCode}`);
    setCompleting(false);
    if (done) kept.drop();
    // Lỗi cũng đọc lại: thường là thương lái vừa đồng ý hoặc máy khác vừa sửa phiếu.
    reload();
  };

  const move = async (cageId: string, number: number, target: WeighingSheetRow) => {
    const saved = await run(() => moveCage(lotId, sheetId, cageId, { moveToSheetId: target.sheetId }),
      `Đã chuyển lồng ${number} sang phiếu ${target.code}`);
    // Số lồng của hai phiếu đều đổi: đọc lại cả phiếu lẫn lô.
    await screen.reload();
    return saved !== undefined;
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

  const keepTitle = keeping ? keepLabel(keeping, sheet ? kgOf(sheet, keeping.cageNumber) : null) : "";

  return (
    <ManagePage title="Phiếu cân" onBack={back}>
      <Loadable data={screen.data} error={screen.error} reload={reload}>
        {({ sheet: data, lot: summary }) => {
          const product = data.products[0];
          const completed = data.weighedAt !== null;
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
          const asked = askedCages(data);
          const targets = moveTargets(data, summary, data.canChangeOrder);
          // Ô trống chỉ đáng báo khi lô còn lồng để cân; đang cân dở thì ô trống là bình thường, chỉ báo lúc hoàn tất.
          const blank = lotLeft > 0 ? blankNumbers(data.cages, slots) : [];
          const warning = blank.length > 0 ? `Phiếu còn trống ${cagesText(blank)}; lô còn ${num(lotLeft, "lồng")} chưa cân` : "";
          const notSaved = saving > 0
            ? `Còn ${num(saving, "lồng")} chưa lưu xong. Đợi lưu xong, hoặc gửi lại hay bỏ lồng bị lỗi.`
            : grid.unsaved.length > 0 ? `Còn ô đang gõ chưa lưu: lồng ${grid.unsaved.join(", ")}.` : "";
          return (
            <>
              <Facts items={[
                ["Cân cho", sheetCustomer(data)],
                ["Đơn", data.orderCode],
                ["Đơn đặt", data.orderKg !== null ? `${num(data.orderKg, "kg")}${asked > 0 ? ` (khoảng ${num(asked, "lồng")})` : ""}` : null],
                ["Phiếu cân", data.sheetCode],
                ["Loại hàu", product?.productName],
                ["Trạng thái lô", lotStatusLabel(data.statusId, data.status).text],
                ["Kg đã hoàn tất", completed ? `${num(data.weighedKg, "kg")} (lúc ${dateTime(data.weighedAt)}${data.weighedByName ? `, ${data.weighedByName}` : ""})` : null],
              ]} />

              <div className="card weighing-total">
                <p className="weighing-total__value">{num(data.cagesKg, "kg")}</p>
                <p className="weighing-total__meta">Phiếu này đã cân {num(data.cages.length, "lồng")}{asked > 0 ? `, đơn cần khoảng ${num(asked, "lồng")}` : ""}</p>
                <p className="weighing-total__meta">Cả lô: {lotCagesText(summary.harvestedCages, lotWeighed)}</p>
                {data.invoiced && <Badge text="Đã có hóa đơn" tone="success" />}
                {data.needsCompleting
                  ? <Badge text={completed ? "Có lồng đã sửa, chưa hoàn tất lại" : "Chưa hoàn tất"} tone="warning" />
                  : completed && <Badge text="Đã hoàn tất" tone="success" />}
                {stageBadge(data)}
              </div>

              {answering && data.canEdit && (
                <Section title={`Lồng ${data.traderName ?? "thương lái"} báo cân sai${data.round ? ` (lần ${num(data.round)})` : ""}`}>
                  <p className="form__hint">Mỗi lồng: cân lại rồi sửa số ở ô của lồng, hoặc ghi lý do không đổi số. Trả lời hết các lồng rồi bấm "Gửi lại".</p>
                  {states.map(({ d, kg, note, state }) => {
                    // Lồng HTX bỏ trống mà lô đã cân đủ lồng thì không cân thêm được, chỉ còn ghi lý do.
                    const noRoom = lotLeft === 0 && !data.cages.some((c) => c.number === d.cageNumber);
                    return (
                      <div key={d.id} className="weighing-dispute">
                        <p className="weighing-dispute__title">Lồng {d.cageNumber}</p>
                        <p className="weighing-dispute__text">HTX lúc báo: {reportedKgText(d)} · {traderClaimText(d)}</p>
                        <div><Badge text={answerStateText(d, kg, note)} tone={state === "reweighed" ? "success" : state === "kept" ? "neutral" : "warning"} /></div>
                        {noRoom && <p className="form__hint">Lô đã cân đủ số lồng đã thu nên không cân thêm lồng này được; ghi lý do không cân.</p>}
                        <div className="weighing-dispute__actions">
                          <Button size="large" variant="secondary" disabled={busy || noRoom} onClick={() => grid.focus(d.cageNumber)}>{kg !== null ? "Cân lại" : "Cân lồng này"}</Button>
                          <Button size="large" variant="secondary" disabled={state === "reweighed" || busy} onClick={() => openKeep(d)}>{keepLabel(d, kg)}</Button>
                        </div>
                      </div>
                    );
                  })}
                  <div className="button-stack">
                    {unresolved.length > 0 && <p className="form__hint">Còn lồng {unresolved.join(", ")} chưa cân lại hay ghi lý do.</p>}
                    {notSaved && <p className="form__hint">{notSaved}</p>}
                    <Button fullWidth size="large" disabled={busy || saving > 0 || unresolved.length > 0} onClick={askComplete}>
                      Gửi lại cho {data.traderName ?? "thương lái"}
                    </Button>
                  </div>
                </Section>
              )}

              {!data.canEdit && (data.awaitingRequestCode && !data.invoiced && !isLotClosed(data.statusId) ? (
                <div className="card form" role="status">
                  <div><Badge text="Chưa nhận đơn" tone="warning" /></div>
                  <p className="block__title">Chưa cân được phiếu này</p>
                  <p className="form__hint">
                    Yêu cầu mua {data.awaitingRequestCode} chưa được nhận đơn. Chủ HTX mở Yêu cầu mua, bấm Nhận đơn thì phiếu cân này tự mở để cân.
                  </p>
                </div>
              ) : (
                <p className="form__intro">{closedText(data)}</p>
              ))}

              <Section title={data.canEdit ? "Cân từng lồng" : "Các lồng"}>
                {data.canEdit && (
                  <p className="form__hint">
                    Gõ số kg vào ô của từng lồng, chạm ô kế tiếp là tự lưu. Xóa trắng một ô đã lưu để xóa lồng.
                    {data.traderName ? ` Số của ${data.traderName} tự cập nhật ở cột bên${needsClosing(data) ? "; hai bên phải khớp từng lồng" : ""}.` : ""}
                    {needsClosing(data) && data.agreement ? ` Sửa lồng nào thì ${data.traderName} phải đồng ý lại.` : ""}
                    {marks.size > 0 ? " Lồng thương lái báo sai nằm trên cùng, có vạch xanh." : ""}
                  </p>
                )}
                {data.canEdit && lotLeft === 0 && (
                  <p className="form__hint">Lô đã cân đủ {num(summary.harvestedCages, "lồng")} đã thu nên không cân thêm được. Cân nhầm thì xóa hoặc chuyển một lồng đã cân.</p>
                )}
                <CageGrid grid={grid} sheet={data} pending={queue.pending} canEdit={data.canEdit} onRetry={queue.retry} onDiscard={queue.discard} />
              </Section>

              {targets.length > 0 && data.cages.length > 0 && (
                <div className="button-stack">
                  <Button fullWidth size="large" variant="secondary" disabled={busy || saving > 0} onClick={() => { if (allSaved()) setMoving(true); }}>
                    Chuyển lồng sang phiếu khác
                  </Button>
                </div>
              )}

              {data.canEdit && data.needsCompleting && !answering && (
                <div className="button-stack">
                  {warning && <p className="weighing-total__warning">{warning}.</p>}
                  {notSaved && <p className="form__hint">{notSaved}</p>}
                  <Button fullWidth size="large" disabled={busy || saving > 0} onClick={askComplete}>
                    {data.traderName ? `Hoàn tất và gửi cho ${data.traderName}` : "Hoàn tất phiếu cân"}
                  </Button>
                </div>
              )}

              <WeighingClosing
                sheet={data}
                disabled={busy || saving > 0}
                notSaved={notSaved}
                ready={allSaved}
                onBusy={setClosing}
                onDone={reload}
              />

              <ConfirmSheet
                visible={completing}
                title={answering ? `Gửi lại cho ${data.traderName ?? "thương lái"}?` : data.traderName ? `Hoàn tất và gửi cho ${data.traderName}?` : "Hoàn tất phiếu cân?"}
                message={<>
                  {warning && <p className="weighing-total__warning">{warning}. Kiểm tra lại trước khi {data.traderName ? "gửi" : "hoàn tất"}.</p>}
                  <p>{answering
                  ? `Phiếu ${data.sheetCode}: ${num(reweighed, "lồng")} cân lại, ${num(keptCount, "lồng")} không đổi số kèm lý do; tổng ${num(data.cagesKg, "kg")}. ${
                    data.traderName ?? "Thương lái"} sẽ xem lại rồi đồng ý hoặc báo tiếp.`
                  : `Phiếu ${data.sheetCode}: ${num(data.cages.length, "lồng")}, tổng ${num(data.cagesKg, "kg")}. Số kg này sẽ là kg cân của phiếu để lập hóa đơn.${
                    traderGap ? ` Thương lái ${data.traderName} cân được ${num(data.traderCagesKg, "kg")}, ${traderGap} so với HTX.` : ""}${
                    data.traderName ? ` Số cân được gửi cho ${data.traderName}${needsClosing(data)
                      ? ": hai bên khớp từng lồng, thương lái đồng ý rồi bạn chốt phiếu thì mới lập được hóa đơn."
                      : ": thương lái đồng ý thì mới lập được hóa đơn, hoặc báo lồng cân sai để HTX cân lại."}` : ""}`}</p>
                </>}
                confirmText={answering ? "Gửi lại" : data.traderName ? "Hoàn tất và gửi" : "Hoàn tất"}
                busy={busy}
                onClose={() => setCompleting(false)}
                onConfirm={() => void complete(data)}
              />

              <MoveCageSheet visible={moving} sheet={data} targets={targets} busy={busy} onClose={() => setMoving(false)} onMove={move} />

              <SheetOrderActions
                sheet={data}
                lot={summary}
                disabled={busy || saving > 0 || grid.unsaved.length > 0}
                onBusy={setChangingOrder}
                onChanged={(next) => { showSheet(next); reload(); }}
                onFailed={reload}
                onDeleted={() => navigate(-1)}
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
