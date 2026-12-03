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
import { highlightedCages } from "@/features/sales/utils/weighingDisputes";
import { isLotClosed, lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { askedCages, sheetSlots } from "@/features/sales/utils/weighingSheets";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

/** Việc tiếp theo trên phiếu cân theo bước của số cân gửi qua lại (chốt 02/12/2026), bằng chữ. */
function stageBadge(data: WeighingSheetView) {
  if (data.agreement) return <Badge text={`Bạn đã đồng ý ${num(data.agreement.agreedKg, "kg")} lúc ${dateTime(data.agreement.agreedAt)}`} tone="success" />;
  if (data.stage === "AwaitingCooperative") {
    return <Badge text={`Chờ HTX trả lời ${num(data.disputes.filter((d) => !d.answer).length, "lồng")} bạn báo sai`} tone="neutral" />;
  }
  if (data.weighedAt === null) return <Badge text="Chờ HTX hoàn tất phiếu cân" tone="neutral" />;
  if (data.needsCompleting || data.stage === "Weighing") return <Badge text="HTX đang sửa số cân, chờ HTX gửi lại" tone="neutral" />;
  if (data.stage === "AwaitingTrader" && data.disputes.some((d) => d.answer)) {
    return <Badge text="HTX đã trả lời các lồng bạn báo sai: xem lại rồi đồng ý hoặc báo tiếp" tone="warning" />;
  }
  return data.needsAgreement ? <Badge text="HTX đã gửi số cân: chờ bạn đồng ý hoặc báo lồng sai" tone="warning" /> : null;
}

/**
 * Một phiếu cân, phía thương lái (chốt 24/11/2026, OMTS-227; theo phiếu từ 03/12/2026, OMTS-223): thương lái tự cân từng lồng bên cạnh HTX, mỗi lồng lưu ngay lên server, hai cột
 * đặt cạnh nhau theo số lồng (lồng N của bạn đối chiếu với lồng N của HTX) và tự cập nhật. Phiếu mở sẵn số ô theo đơn, gõ thẳng vào ô, thêm lồng bằng nút ở cuối lưới; các lồng được lưu
 * lần lượt ở nền. Số của HTX là số chính thức. HTX hoàn tất phiếu cân là gửi số cân cho thương lái (chốt 02/12/2026): thương lái bấm "Đồng ý số cân"
 * (theo số HTX), hoặc "Báo lồng cân sai" kèm số kg mình cân và ghi chú, kể cả lồng mình đã cân mà HTX chưa cân; HTX cân lại hoặc giữ số kèm lý do rồi gửi lại, lặp tới khi đồng ý. Lồng HTX vừa
 * trả lời đổi màu và nằm trên cùng bảng đối chiếu. Chưa đồng ý thì HTX chưa lập được hóa đơn cho phiếu. Server quyết định ai được đồng ý, báo sai và lúc nào.
 */
export default function MyWeighingSheetPage() {
  const { sheetId = "" } = useParams();
  const sheet = useLoad(() => myWeighingSheet(sheetId), [sheetId]);
  const navigate = useNavigate();
  const { busy, run } = useAction();
  // Thêm, sửa, xóa lồng đều đi qua một hàng đợi theo thứ tự làm; mỗi thao tác có mã riêng, giữ nguyên khi gửi lại để server không cân trùng.
  const queue = useCageQueue("trader", "", sheetId, { onSaved: sheet.setData, onStale: () => void sheet.reload() });
  const marks = useMemo(() => (sheet.data ? highlightedCages(sheet.data, "trader") : new Map<number, string>()), [sheet.data]);
  const grid = useCageGrid({ side: "trader", sheet: sheet.data, slots: sheet.data ? sheetSlots(sheet.data, null) : 0, queue, marks });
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
          // HTX đang cân dở thì lồng chưa cân là bình thường: chỉ báo khi HTX đã gửi số cân.
          const missing = data.weighedAt !== null ? cagesText(unweighedByCooperative(data)) : "";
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

              <div className="card weighing-total">
                <p className="weighing-total__meta">Số chính thức của HTX</p>
                <p className="weighing-total__value">{num(data.cagesKg, "kg")}</p>
                <p className="weighing-total__meta">
                  HTX cân {num(data.cages.length, "lồng")}; bạn cân {num(data.traderCages.length, "lồng")}, {num(data.traderCagesKg, "kg")}
                </p>
                {missing && <p className="weighing-total__warning">HTX chưa cân {missing} bạn đã cân</p>}
                {stageBadge(data)}
              </div>

              <p className="form__intro">
                Bạn cân cùng HTX ở cảng để đối chiếu. Số của HTX là số chính thức để lập hóa đơn: HTX gửi số cân xong, lồng nào sai thì bấm "Báo lồng cân sai".
              </p>

              {!data.canEdit && <p className="form__intro">{data.invoiced ? "Phiếu cân đã có hóa đơn nên không thay đổi được." : "Lô đã đóng nên không cân thêm hay sửa lồng được nữa."}</p>}

              <Section title="Cân và đối chiếu với HTX">
                {answered && <p className="form__hint">Các lồng HTX vừa trả lời (lần báo {num(data.round)}) nằm trên cùng, nền xanh.</p>}
                {data.stage === "AwaitingCooperative" && <p className="form__hint">Các lồng bạn báo sai nằm trên cùng, nền xanh. HTX trả lời xong sẽ gửi lại cho bạn.</p>}
                {data.canEdit && <p className="form__hint">Gõ số kg bạn cân vào ô của từng lồng, chạm ô kế tiếp là tự lưu. Xóa trắng một ô đã lưu để xóa lồng. Số của HTX tự cập nhật.</p>}
                <CageGrid grid={grid} sheet={data} pending={queue.pending} canEdit={data.canEdit} onRetry={queue.retry} onDiscard={queue.discard} />
              </Section>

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
                  <p>{`Phiếu ${data.sheetCode}: HTX chốt ${num(data.cages.length, "lồng")}, tổng ${num(data.weighedKg ?? data.cagesKg, "kg")}. ${
                  gap ? `Bạn cân được ${num(data.traderCagesKg, "kg")}, ${gap} so với HTX. ` : data.traderCages.length > 0 ? (data.cagesKg !== null ? "Khớp với tổng bạn cân. " : "") : "Bạn chưa cân lồng nào để đối chiếu. "
                }Số chính thức là số của HTX: đồng ý xong thì HTX lập hóa đơn theo số này. Lồng nào sai hoặc thiếu thì bấm "Báo lồng cân sai" thay vì đồng ý.`}</p>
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
