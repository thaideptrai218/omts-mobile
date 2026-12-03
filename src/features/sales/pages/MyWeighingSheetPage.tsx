import type { DisputeCage, WeighingSheetView } from "@/features/sales/models/LotWeighing";
import { useMemo, useState } from "react";
import { Button, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { CageGrid } from "@/features/sales/components/CageGrid/CageGrid";
import { DisputeCagesSheet } from "@/features/sales/components/DisputeCagesSheet/DisputeCagesSheet";
import { useCageGrid } from "@/features/sales/hooks/useCageGrid";
import { useCageQueue } from "@/features/sales/hooks/useCageQueue";
import { useSheetRefresh } from "@/features/sales/hooks/useSheetRefresh";
import { agreeWeighing, disputeWeighing, myWeighingSheet } from "@/features/sales/services/lotWeighingService";
import { cagesText, kgGap, unweighedByCooperative } from "@/features/sales/utils/cageSlots";
import { mismatchLines, missingByTrader, needsClosing } from "@/features/sales/utils/weighingClosing";
import { highlightedCages } from "@/features/sales/utils/weighingDisputes";
import { isLotClosed, lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { askedCages, sheetSlots } from "@/features/sales/utils/weighingSheets";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

/** Việc tiếp theo trên phiếu cân theo bước của số cân gửi qua lại (chốt 02/12/2026), bằng chữ. */
function stageBadge(data: WeighingSheetView) {
  if (data.closure) return <Badge text={`HTX đã chốt${data.closure.onBehalfReason ? " hộ" : ""} lúc ${dateTime(data.closure.closedAt)}`} tone="success" />;
  if (data.agreement) {
    return <Badge text={`Bạn đã đồng ý ${num(data.agreement.agreedKg, "kg")} lúc ${dateTime(data.agreement.agreedAt)}${needsClosing(data) ? ", chờ HTX chốt" : ""}`} tone="success" />;
  }
  if (data.stage === "AwaitingCooperative") {
    return <Badge text={`Chờ HTX trả lời ${num(data.disputes.filter((d) => !d.answer).length, "lồng")} bạn báo sai`} tone="neutral" />;
  }
  if (data.weighedAt === null) return <Badge text="Chờ HTX hoàn tất phiếu cân" tone="neutral" />;
  if (data.needsCompleting || data.stage === "Weighing") return <Badge text="HTX đang sửa số cân, chờ HTX gửi lại" tone="neutral" />;
  if (data.stage === "AwaitingTrader" && data.disputes.some((d) => d.answer)) {
    return <Badge text="HTX đã trả lời các lồng bạn báo sai: xem lại rồi đồng ý hoặc báo tiếp" tone="warning" />;
  }
  if (!data.needsAgreement) return null;
  if (needsClosing(data) && !data.canAgree) return <Badge text="HTX đã gửi số cân: khớp từng lồng rồi mới đồng ý được" tone="warning" />;
  return <Badge text="HTX đã gửi số cân: chờ bạn đồng ý hoặc báo lồng sai" tone="warning" />;
}

/** Vì sao phiếu không cân được nữa. */
function closedText(data: WeighingSheetView): string {
  if (data.invoiced) return "Phiếu cân đã có hóa đơn nên không thay đổi được.";
  if (data.closure) return "Phiếu cân đã chốt nên chỉ để xem. Cần sửa thì nhờ HTX mở lại phiếu.";
  return "Lô đã đóng nên không cân thêm hay sửa lồng được nữa.";
}

/** Số cân hai bên: thương lái chưa nhập đủ lồng thì chưa hiện kg của HTX, nói rõ còn thiếu lồng nào; đã hiện thì nói rõ lồng nào chưa khớp. */
function Totals({ data }: { data: WeighingSheetView }) {
  const missing = missingByTrader(data);
  const lines = needsClosing(data) ? mismatchLines(data, "trader") : [];
  // Server bản cũ chưa báo lồng chưa khớp: chỉ nói lồng HTX bỏ trống, khi HTX đã gửi số cân.
  const unweighed = !needsClosing(data) && data.weighedAt !== null ? cagesText(unweighedByCooperative(data)) : "";
  return (
    <div className="card weighing-total">
      <p className="weighing-total__meta">{data.cooperativeKgHidden ? "Bạn đã cân" : "HTX đã cân"}</p>
      <p className="weighing-total__value">{num(data.cooperativeKgHidden ? data.traderCagesKg : data.cagesKg, "kg")}</p>
      <p className="weighing-total__meta">
        HTX cân {num(data.cages.length, "lồng")}; bạn cân {num(data.traderCages.length, "lồng")}{data.cooperativeKgHidden ? "" : `, ${num(data.traderCagesKg, "kg")}`}
      </p>
      {data.cooperativeKgHidden && (
        <p className="weighing-total__warning">Bạn còn thiếu {cagesText(missing)} HTX đã cân. Nhập đủ thì mới thấy số kg của HTX.</p>
      )}
      {lines.map((line) => <p key={line} className="weighing-total__warning weighing-total__warning--bad">{line}.</p>)}
      {unweighed && <p className="weighing-total__warning">HTX chưa cân {unweighed} bạn đã cân</p>}
      {stageBadge(data)}
      {data.closure?.onBehalfReason && <p className="weighing-total__meta">HTX chốt hộ vì: {data.closure.onBehalfReason}</p>}
    </div>
  );
}

/**
 * Một phiếu cân, phía thương lái (chốt 24/11/2026, OMTS-227; theo phiếu từ 03/12/2026, OMTS-223): thương lái tự cân từng lồng bên cạnh HTX, mỗi lồng lưu ngay lên server, hai cột
 * đặt cạnh nhau theo số lồng (lồng N của bạn đối chiếu với lồng N của HTX) và tự cập nhật. Phiếu mở sẵn số ô theo đơn, gõ thẳng vào ô, thêm lồng bằng nút ở cuối lưới; các lồng được lưu
 * lần lượt ở nền. Chưa nhập đủ các lồng HTX đã cân thì chưa thấy kg của HTX; hai bên phải khớp từng lồng thì mới đồng ý được (chốt 03/12/2026, xem `weighingClosing`). HTX hoàn tất
 * phiếu cân là gửi số cân cho thương lái (chốt 02/12/2026): thương lái bấm "Đồng ý số cân", hoặc "Báo lồng cân sai" kèm số kg mình cân và ghi chú, kể cả lồng mình đã cân mà HTX chưa cân; HTX cân lại hoặc giữ số kèm lý do rồi gửi lại, lặp tới khi đồng ý. Lồng HTX vừa
 * trả lời đổi màu và nằm trên cùng bảng đối chiếu. Đồng ý rồi Chủ HTX chốt phiếu, hai bên khóa; HTX chốt hộ thì hiện lý do. Server quyết định ai được đồng ý, báo sai và lúc nào.
 */
export default function MyWeighingSheetPage() {
  const { sheetId = "" } = useParams();
  const sheet = useLoad(() => myWeighingSheet(sheetId), [sheetId]);
  const navigate = useNavigate();
  const { busy, run } = useAction();
  // Thêm, sửa, xóa lồng đều đi qua một hàng đợi theo thứ tự làm; mỗi thao tác có mã riêng, giữ nguyên khi gửi lại để server không cân trùng.
  const queue = useCageQueue("trader", "", sheetId, { onSaved: sheet.setData, onStale: () => void sheet.reload() });
  const marks = useMemo(() => (sheet.data ? highlightedCages(sheet.data, "trader") : new Map<number, string>()), [sheet.data]);
  const grid = useCageGrid({ side: "trader", sheet: sheet.data, slots: sheet.data ? sheetSlots(sheet.data, null) : 0, editable: !sheet.data || sheet.data.canEdit, queue, marks });
  const [leaving, setLeaving] = useState(false);
  const [agreeing, setAgreeing] = useState(false);
  const [disputing, setDisputing] = useState(false);
  const [disputeSession, setDisputeSession] = useState(0);
  const [reported, setReported] = useState<DisputeCage[] | null>(null);
  const saving = queue.pending.length;

  useSheetRefresh({
    data: sheet.data,
    load: () => myWeighingSheet(sheetId),
    apply: sheet.setData,
    blocked: busy || agreeing || disputing || grid.removing !== null || queue.pending.some((p) => p.status === "saving"),
    stopped: sheet.data !== null && isLotClosed(sheet.data.statusId),
    onGone: () => { sheet.setData(null); void sheet.reload(); },
  });

  const back = () => (saving > 0 || grid.unsaved.length > 0 ? setLeaving(true) : navigate(-1));

  /** Mở bước đồng ý hay báo sai, sau khi các ô đang gõ dở đã được đưa đi lưu. */
  const whenSaved = (next: () => void) => {
    if (grid.flush() && grid.unsaved.length === 0) next();
  };

  const agree = async (current: WeighingSheetView) => {
    const saved = await run(() => agreeWeighing(sheetId, { rowVersion: current.rowVersion }), `Đã đồng ý số cân phiếu ${current.sheetCode}`);
    setAgreeing(false);
    // HTX vừa sửa hoặc hoàn tất lại phiếu cân sau khi mở (409): đọc lại để xem số mới rồi đồng ý lại.
    if (saved) sheet.setData(saved);
    else void sheet.reload();
  };

  const dispute = async (current: WeighingSheetView, cages: DisputeCage[]) => {
    const saved = await run(() => disputeWeighing(sheetId, { rowVersion: current.rowVersion, cages }), `Đã gửi ${num(cages.length, "lồng")} cân sai cho HTX`);
    setReported(null);
    // HTX vừa gửi lại số khác (409): đọc lại để xem số mới rồi báo lại.
    if (saved) {
      setDisputing(false);
      sheet.setData(saved);
    } else void sheet.reload();
  };

  return (
    <ManagePage title="Phiếu cân" onBack={back}>
      <Loadable data={sheet.data} error={sheet.error} reload={() => void sheet.reload()}>
        {(data) => {
          const product = data.products[0];
          const gap = data.traderCages.length > 0 ? kgGap(data.cagesKg, data.traderCagesKg) : "";
          const answered = data.stage === "AwaitingTrader" && data.disputes.some((d) => d.answer);
          const asked = askedCages(data);
          const closing = needsClosing(data);
          // Server bản cũ cho đồng ý khi chưa khớp: nhắc lồng HTX bỏ trống, khi HTX đã gửi số cân (đang cân dở thì lồng chưa cân là bình thường).
          const missing = !closing && data.weighedAt !== null ? cagesText(unweighedByCooperative(data)) : "";
          const unmatched = closing && !data.closure && (data.cooperativeKgHidden || (data.mismatchedCages ?? []).length > 0);
          const notSaved = saving > 0
            ? `Còn ${num(saving, "lồng")} của bạn chưa lưu xong. Đợi lưu xong, hoặc gửi lại hay bỏ lồng bị lỗi.`
            : grid.unsaved.length > 0 ? `Còn ô đang gõ chưa lưu: lồng ${grid.unsaved.join(", ")}.` : "";
          return (
            <>
              <Facts items={[
                ["Phiếu cân", data.sheetCode],
                ["Đơn", data.orderCode],
                ["Đơn đặt", data.orderKg !== null ? `${num(data.orderKg, "kg")}${asked > 0 ? ` (khoảng ${num(asked, "lồng")})` : ""}` : null],
                ["Loại hàu", product?.productName],
                ["Trạng thái lô", lotStatusLabel(data.statusId, data.status).text],
                ["HTX đã gửi", data.weighedAt !== null ? `${data.weighedKg !== null ? `${num(data.weighedKg, "kg")} ` : ""}lúc ${dateTime(data.weighedAt)}` : null],
              ]} />

              <Totals data={data} />

              {data.canEdit ? (
                <p className="form__intro">
                  {closing
                    ? "Ở cảng chỉ có một cái cân: bạn và HTX cùng nhập kg từng lồng, phải khớp hết thì bạn mới đồng ý được. Lồng chưa khớp thì hai bên trao đổi, ai nhập sai người đó sửa."
                    : "Bạn cân cùng HTX ở cảng để đối chiếu. HTX gửi số cân xong, lồng nào sai thì bấm \"Báo lồng cân sai\"."}
                </p>
              ) : <p className="form__intro">{closedText(data)}</p>}

              <Section title="Cân và đối chiếu với HTX">
                {answered && <p className="form__hint">Các lồng HTX vừa trả lời (lần báo {num(data.round)}) nằm trên cùng, có vạch xanh.</p>}
                {data.stage === "AwaitingCooperative" && <p className="form__hint">Các lồng bạn báo sai nằm trên cùng, có vạch xanh. HTX trả lời xong sẽ gửi lại cho bạn.</p>}
                {data.canEdit && <p className="form__hint">Gõ số kg bạn cân vào ô của từng lồng, chạm ô kế tiếp là tự lưu. Xóa trắng một ô đã lưu để xóa lồng. Số của HTX tự cập nhật.</p>}
                {closing && data.agreement && data.canEdit && <p className="form__hint">Thêm, sửa hay xóa lồng lúc này thì việc đồng ý bị hủy, bạn phải đồng ý lại.</p>}
                <CageGrid grid={grid} sheet={data} pending={queue.pending} canEdit={data.canEdit} onRetry={queue.retry} onDiscard={queue.discard} />
              </Section>

              {unmatched && !data.canAgree && data.weighedAt !== null && (
                <p className="form__hint">{data.cooperativeKgHidden
                  ? "Nhập đủ các lồng HTX đã cân rồi mới đồng ý số cân được."
                  : "Còn lồng chưa khớp nên chưa đồng ý số cân được. Sửa lồng bạn nhập sai, hoặc báo HTX sửa lồng của HTX."}</p>
              )}

              {(data.canAgree || data.canDispute) && (
                <div className="button-stack">
                  {missing && <p className="weighing-total__warning">HTX chưa cân {missing} bạn đã cân.</p>}
                  {notSaved && <p className="form__hint">{notSaved}</p>}
                  {data.canAgree && <Button fullWidth size="large" disabled={busy || saving > 0} onClick={() => whenSaved(() => setAgreeing(true))}>Đồng ý số cân</Button>}
                  {data.canDispute && (
                    <Button fullWidth size="large" variant="secondary" disabled={busy || saving > 0}
                      onClick={() => whenSaved(() => { setDisputeSession((n) => n + 1); setDisputing(true); })}>Báo lồng cân sai</Button>
                  )}
                </div>
              )}

              <DisputeCagesSheet visible={disputing && reported === null} session={disputeSession} sheet={data} busy={busy} onClose={() => setDisputing(false)} onSubmit={setReported} />

              <ConfirmSheet
                visible={reported !== null}
                title={`Gửi ${num(reported?.length ?? 0, "lồng")} cân sai cho HTX?`}
                message={`Phiếu ${data.sheetCode}: ${(reported ?? []).map((c) => `lồng ${c.number} bạn cân ${num(c.kg, "kg")}`).join("; ")}. HTX sẽ cân lại, hoặc ghi lý do không đổi số, rồi gửi lại cho bạn.`}
                confirmText="Gửi cho HTX"
                cancelText="Sửa lại"
                busy={busy}
                onClose={() => setReported(null)}
                onConfirm={() => { if (reported) void dispute(data, reported); }}
              />

              <ConfirmSheet
                visible={agreeing}
                title="Đồng ý số cân?"
                message={<>
                  {missing && <p className="weighing-total__warning">HTX chưa cân {missing} bạn đã cân.</p>}
                  <p>{closing ? `Phiếu ${data.sheetCode}: hai bên khớp ${num(data.cages.length, "lồng")}, tổng ${num(data.weighedKg ?? data.cagesKg, "kg")}. Đồng ý xong thì HTX chốt phiếu rồi lập hóa đơn theo số này. Trước khi HTX chốt, sửa lồng nào thì phải đồng ý lại.`
                  : `Phiếu ${data.sheetCode}: HTX gửi ${num(data.cages.length, "lồng")}, tổng ${num(data.weighedKg ?? data.cagesKg, "kg")}. ${
                  gap ? `Bạn cân được ${num(data.traderCagesKg, "kg")}, ${gap} so với HTX. ` : data.traderCages.length > 0 ? (data.cagesKg !== null ? "Khớp với tổng bạn cân. " : "") : "Bạn chưa cân lồng nào để đối chiếu. "
                }Đồng ý xong thì HTX lập hóa đơn theo số này. Lồng nào sai hoặc thiếu thì bấm "Báo lồng cân sai" thay vì đồng ý.`}</p>
                </>}
                confirmText="Đồng ý số cân"
                busy={busy}
                onClose={() => setAgreeing(false)}
                onConfirm={() => void agree(data)}
              />
            </>
          );
        }}
      </Loadable>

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
