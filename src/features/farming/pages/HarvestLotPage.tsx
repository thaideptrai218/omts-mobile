import type { HarvestLot, LotCloseDraft, LotMovement } from "@/features/farming/models/HarvestLot";
import type { OpenAttendanceEmployee } from "@/features/farming/models/Seeding";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { PhotoGrid } from "@/components/PhotoGrid/PhotoGrid";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { CloseLotSheet } from "@/features/farming/components/CloseLotSheet/CloseLotSheet";
import { RecordHistory } from "@/features/farming/components/RecordHistory/RecordHistory";
import { closeHarvestLot, getHarvestLot, lotMovements, removeHarvestLot, reopenHarvestLot } from "@/features/farming/services/harvestLotService";
import {
  closedText, invoiceableOrders, isLotForSale, LOT_LIMITS, LOT_STATUS, movementKg, movementText, seedLotText,
} from "@/features/farming/utils/harvestLotText";
import { openCrewOf } from "@/features/farming/utils/openCrew";
import { ORDER_STATUS } from "@/features/sales/services/salesOrderService";
import { lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { useAction } from "@/hooks/useAction";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { absoluteUrl } from "@/services/httpClient";
import { date, dateTime, money, num } from "@/utils/format";
import { hasPermissionAction } from "@/utils/permissionAction";

type Ask = "close" | "reopen" | "remove";

const OPEN_ORDERS = [ORDER_STATUS.draft, ORDER_STATUS.delivering];

/** Một lô thu hoạch (HARVEST-01 đến 03): số kg, chuyến thu, hàng đã bán, và các việc làm được theo trạng thái lô. */
export default function HarvestLotPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const can = useBusinessPermission();
  const permissions = useAtomValue(permissionsAtom);
  const { openSnackbar } = useSnackbar();
  const { busy, run } = useAction();
  const loaded = useLoad(() => getHarvestLot(id), [id]);
  const moves = useLoad(() => lotMovements(id), [id]);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [openCrew, setOpenCrew] = useState<OpenAttendanceEmployee[] | null>(null);
  const owner = !!permissions?.isCooperativeOwner;
  const lot = loaded.data;

  const show = (saved: HarvestLot) => { loaded.setData(saved); void moves.reload(); };

  const close = async (draft: LotCloseDraft): Promise<boolean> => {
    if (!lot) return false;
    const saved = await run(async () => {
      try {
        return await closeHarvestLot(lot, draft);
      } catch (e) {
        const crew = openCrewOf(e);
        // Còn người thu chưa chấm công ra: chỉ Chủ HTX đóng được, kèm lý do.
        if (!crew || !owner) throw e;
        setOpenCrew(crew);
        return null;
      }
    });
    if (!saved) return false;
    openSnackbar({ text: `Đã đóng lô ${lot.lotCode}.`, type: "success", duration: 4000 });
    show(saved);
    return true;
  };

  const withReason = async (reason: string): Promise<boolean> => {
    if (!lot) return false;
    if (ask === "remove") {
      const removed = await run(() => removeHarvestLot(lot, reason), `Đã xóa lô ${lot.lotCode}.`);
      if (removed) navigate(-1);
      return !!removed;
    }
    const saved = await run(() => reopenHarvestLot(lot, reason), `Đã mở lại lô ${lot.lotCode}.`);
    if (saved) show(saved);
    return !!saved;
  };

  return (
    <ManagePage title={lot ? `Lô ${lot.lotCode}` : "Lô thu hoạch"}>
      <Loadable data={lot} error={loaded.error} reload={() => void loaded.reload()}>{(l) => {
        const waiting = l.statusId === LOT_STATUS.awaitingWeighing;
        const selling = isLotForSale(l.statusId) && l.figures.remainingKg > 0;
        const refs = l.references;
        const orders = invoiceableOrders(l, OPEN_ORDERS);
        return <>
          <div className="card form">
            <Badge {...lotStatusLabel(l.statusId, l.status)} />
            <p className="form__intro">
              {waiting ? "Lô chưa cân nên chưa bán được." : l.statusId === LOT_STATUS.closed ? `Đóng ${closedText(l)}` : `Còn ${num(l.figures.remainingKg, "kg")} để bán.`}
            </p>
            {l.autoCloseHeld && l.statusId !== LOT_STATUS.closed && <p className="form__hint">Lô đã quá hạn đóng nhưng còn phiếu cân chưa lập hóa đơn.</p>}
          </div>

          <Section title="Số lượng">
            <Facts items={[
              ["Số lồng", num(l.cageCount, "lồng")],
              ["Kg ước tính", l.weighedKg === null ? num(l.estimatedKg, "kg") : null],
              ["Kg cân thực tế", l.weighedKg === null ? "Chưa cân" : num(l.weighedKg, "kg")],
              ["Đã bán", num(l.figures.soldKg, "kg")],
              ["Khách trả lại", l.figures.returnedKg ? num(l.figures.returnedKg, "kg") : null],
              ["Hao hụt", l.figures.lostKg ? num(l.figures.lostKg, "kg") : null],
              ["Trong đó xuất hủy", l.figures.disposedKg ? num(l.figures.disposedKg, "kg") : null],
              ["Còn lại", num(l.figures.remainingKg, "kg")],
            ]} />
            {l.productLines.length > 1 && <Rows>{l.productLines.map((p) => <Row key={p.productId} title={p.productName}
              meta={num(p.cageCount, "lồng")} value={p.weighedKg === null ? "chờ cân" : num(p.weighedKg, "kg")} />)}</Rows>}
            {l.figures.notFinal && !waiting && <p className="form__hint">Số liệu chưa chốt vì lô còn đang bán.</p>}
          </Section>

          <Section title="Chuyến thu">
            <Facts items={[
              ["Thu lúc", dateTime(l.harvestedAt)],
              ["Vùng và bè", `${l.zoneCode} · ${l.raftCode}`],
              ["Sản phẩm", l.productLines.map((p) => p.productName).join(", ")],
              ["Luống thu", l.laneNumbers.join(", ")],
              ["Luống đã thu hết", l.finishedLaneNumbers.join(", ")],
              ["Người thu", l.crew?.map((m) => m.name).join(", ")],
              ["Người ghi nhận", l.recordedByName],
              ["Cân lúc", l.weighedAt ? `${dateTime(l.weighedAt)}${l.weighedByName ? ` · ${l.weighedByName}` : ""}` : null],
              ["Lô giống", seedLotText(l)],
              ["Đợt ươm", refs?.nurseryBatch?.code ?? null],
              ["Kế hoạch thu hoạch", l.harvestPlan?.code ?? null],
              ["Kế hoạch ngày làm", l.workDayPlanCode ?? null],
              ["Đơn đặt hàng", refs?.salesOrders.map((o) => o.code).join(", ")],
              ["Hóa đơn bán hết lô", refs?.closedByInvoice?.code ?? null],
              ["Mở lại ngày", l.reopenedOn ? date(l.reopenedOn) : null],
              ["Lý do thu vượt kế hoạch", l.overPlanReason],
            ]} />
            {hasPermissionAction(permissions, "HARVESTS", "View", l.zoneId) && (
              <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/manage/rafts/${l.raftId}/history?zone=${encodeURIComponent(l.zoneId)}&tab=harvest`)}>
                Lịch sử thu hoạch của bè
              </Button>
            )}
          </Section>
          {l.photos.length > 0 && <Section title="Ảnh thu hoạch">
            <PhotoGrid photos={l.photos.map((p) => ({ id: p.key, url: absoluteUrl(p.url) ?? p.url }))} alt="Ảnh thu hoạch" />
          </Section>}

          <Section title="Hàng vào, ra của lô">
            <Loadable data={moves.data} error={moves.error} reload={() => void moves.reload()}>{(list) => list.length
              ? <Rows>{list.map((m) => <Movement key={m.id} move={m} />)}</Rows>
              : <Empty title="Chưa có lần bán nào" text="Hàng của lô vào kho sau khi cân." />}</Loadable>
          </Section>

          <div className="button-stack">
            {l.canWeigh && owner && <Button fullWidth size="large" variant={waiting ? undefined : "secondary"} disabled={busy}
              onClick={() => navigate(`/manage/weighings/${l.id}`)}>{l.weighedKg === null ? "Cân thực tế" : "Cân lại"}</Button>}
            {selling && can("SALES_INVOICES", "Create") && orders.map((o) => <Button key={o.id} fullWidth size="large" disabled={busy}
              onClick={() => navigate(`/manage/sales-orders/${o.id}/invoice`)}>Lập hóa đơn cho {o.code}</Button>)}
            {selling && can("PRODUCT_DISPOSALS", "Create", l.zoneId) && <Button fullWidth size="large" variant="secondary" disabled={busy}
              onClick={() => navigate(`/manage/disposals/new?lot=${l.id}`)}>Xuất hủy</Button>}
            {l.canClose && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setAsk("close")}>Đóng lô</Button>}
            {l.statusId === LOT_STATUS.closed && l.canReopen && !refs?.closedByInvoice && <Button fullWidth size="large" variant="secondary" disabled={busy}
              onClick={() => setAsk("reopen")}>Mở lại lô</Button>}
            {l.canCorrect && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => navigate(`/manage/harvest-lots/${l.id}/edit`)}>Sửa lô</Button>}
            {can("LOT_TRACING", "View", l.zoneId) && <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/manage/lot-trace/${l.id}`)}>Truy vết lô</Button>}
            <RecordHistory kind="harvest-lots" id={l.id} />
            {l.canRemove && can("HARVESTS", "Delete", l.zoneId) && <Button fullWidth size="large" variant="tertiary" type="danger" disabled={busy}
              onClick={() => setAsk("remove")}>Xóa lô</Button>}
          </div>

          <CloseLotSheet lot={ask === "close" ? l : null} openCrew={openCrew} busy={busy} onClose={() => { setAsk(null); setOpenCrew(null); }} onConfirm={close} />
          <ReasonSheet visible={ask === "reopen" || ask === "remove"} busy={busy} required danger={ask === "remove"} maxLength={LOT_LIMITS.reason}
            title={ask === "remove" ? `Xóa lô ${l.lotCode}?` : `Mở lại lô ${l.lotCode}?`}
            intro={ask === "remove" ? "Lô và ảnh của lô bị gỡ khỏi danh sách. Chỉ xóa khi ghi nhầm; lý do được lưu lại." : "Lô được bán lại, số kg đã trừ khi đóng lô trở lại kho."}
            confirmText={ask === "remove" ? "Xóa lô" : "Mở lại lô"} onClose={() => setAsk(null)} onConfirm={withReason} />
        </>;
      }}</Loadable>
    </ManagePage>
  );
}

function Movement({ move }: { move: LotMovement }) {
  const navigate = useNavigate();
  const to = move.documentId && move.kind === "Sale" ? `/manage/invoices/${move.documentId}`
    : move.documentId && move.kind === "Disposal" ? `/manage/disposals/${move.documentId}` : null;
  return <Row title={`${movementText(move.kind)}${move.documentCode ? ` · ${move.documentCode}` : ""}`} value={movementKg(move)}
    meta={[dateTime(move.occurredAt), move.partyName, move.salesOrderCode && `đơn ${move.salesOrderCode}`, move.transactionPrice ? `${money(move.transactionPrice)}/kg` : null].filter(Boolean).join(" · ")}
    onClick={to ? () => navigate(to) : undefined} />;
}
