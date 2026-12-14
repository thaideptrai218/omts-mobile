import { useState } from "react";
import { Button, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { RecordHistory } from "@/features/farming/components/RecordHistory/RecordHistory";
import { cancelDisposal, completeDisposal, getDisposal, removeDisposal } from "@/features/farming/services/oysterDisposalService";
import { DISPOSAL_LIMITS, DISPOSAL_STATUS, disposalLabel } from "@/features/farming/utils/oysterDisposal";
import { useAction } from "@/hooks/useAction";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, num } from "@/utils/format";

type Ask = "complete" | "remove" | "cancel";

/** Một phiếu xuất hủy hàu: các lô và số kg đã bỏ; hoàn thành phiếu tạm, sửa, hủy, chép thành phiếu mới. */
export default function OysterDisposalPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const can = useBusinessPermission();
  const { busy, run } = useAction();
  const loaded = useLoad(() => getDisposal(id), [id]);
  const [ask, setAsk] = useState<Ask | null>(null);
  const disposal = loaded.data;

  const confirm = async () => {
    if (!disposal) return;
    if (ask === "remove") {
      const removed = await run(() => removeDisposal(disposal), `Đã xóa phiếu tạm ${disposal.code}.`);
      setAsk(null);
      if (removed) navigate(-1);
      return;
    }
    const saved = await run(() => completeDisposal(disposal), `Đã hoàn thành phiếu ${disposal.code}.`);
    setAsk(null);
    if (saved) loaded.setData(saved);
  };

  const cancel = async (reason: string): Promise<boolean> => {
    if (!disposal) return false;
    const saved = await run(() => cancelDisposal(disposal, reason), `Đã hủy phiếu ${disposal.code}, số kg trở lại lô.`);
    if (saved) loaded.setData(saved);
    return !!saved;
  };

  return (
    <ManagePage title={disposal ? `Xuất hủy ${disposal.code}` : "Xuất hủy hàu"}>
      <Loadable data={disposal} error={loaded.error} reload={() => void loaded.reload()}>{(d) => {
        const draft = d.statusId === DISPOSAL_STATUS.draft;
        const completed = d.statusId === DISPOSAL_STATUS.completed;
        const mayEdit = can("PRODUCT_DISPOSALS", "Edit", d.zoneId);
        const mayDelete = can("PRODUCT_DISPOSALS", "Delete", d.zoneId);
        return <>
          <Facts items={[
            ["Trạng thái", <Badge key="status" {...disposalLabel(d.statusId)} />],
            ["Ngày xuất hủy", dateTime(d.disposedAt)],
            ["Vùng nuôi", d.zoneCode],
            ["Lý do", d.reason],
            ["Ghi chú", d.notes],
            ["Tổng số kg", num(d.totalKg, "kg")],
            ["Người lập", d.createdBy],
            ["Hoàn thành lúc", d.completedAt ? dateTime(d.completedAt) : null],
            ["Hủy lúc", d.cancelledAt ? dateTime(d.cancelledAt) : null],
            ["Lý do hủy phiếu", d.cancelReason],
          ]} />
          <Section title="Hàu xuất hủy">
            {d.lines.length
              ? <Rows>{d.lines.map((l) => <Row key={l.id} title={l.productName} meta={[`Lô ${l.lotCode}`, l.note].filter(Boolean).join(" · ")} value={num(l.kg, "kg")}
                onClick={() => navigate(`/manage/harvest-lots/${l.harvestLotId}`)} />)}</Rows>
              : <Empty title="Phiếu chưa có dòng nào" text="Bấm Sửa phiếu để thêm lô cần xuất hủy." />}
          </Section>
          {draft && <p className="form__hint">Phiếu tạm chưa trừ số kg của lô. Hoàn thành phiếu thì mới trừ.</p>}
          <div className="button-stack">
            {draft && mayEdit && <Button fullWidth size="large" disabled={busy} onClick={() => setAsk("complete")}>Hoàn thành phiếu</Button>}
            {(draft || completed) && mayEdit && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => navigate(`/manage/disposals/${d.id}/edit`)}>Sửa phiếu</Button>}
            {can("PRODUCT_DISPOSALS", "Create", d.zoneId) && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => navigate(`/manage/disposals/new?copy=${d.id}`)}>Chép thành phiếu mới</Button>}
            <RecordHistory kind="product-disposals" id={d.id} />
            {draft && mayDelete && <Button fullWidth size="large" variant="tertiary" type="danger" disabled={busy} onClick={() => setAsk("remove")}>Xóa phiếu tạm</Button>}
            {completed && mayDelete && <Button fullWidth size="large" variant="tertiary" type="danger" disabled={busy} onClick={() => setAsk("cancel")}>Hủy phiếu</Button>}
          </div>
          <ConfirmSheet visible={ask === "complete" || ask === "remove"} busy={busy} danger={ask === "remove"}
            title={ask === "remove" ? `Xóa phiếu tạm ${d.code}?` : `Hoàn thành phiếu ${d.code}?`}
            message={ask === "remove" ? "Phiếu tạm bị xóa hẳn khỏi danh sách." : `${num(d.totalKg, "kg")} hàu sẽ trừ khỏi các lô của phiếu.`}
            confirmText={ask === "remove" ? "Xóa phiếu" : "Hoàn thành"} onClose={() => setAsk(null)} onConfirm={() => void confirm()} />
          <ReasonSheet visible={ask === "cancel"} busy={busy} required danger maxLength={DISPOSAL_LIMITS.text} title={`Hủy phiếu ${d.code}?`}
            intro={`${num(d.totalKg, "kg")} hàu trở lại các lô của phiếu.`} confirmText="Hủy phiếu" onClose={() => setAsk(null)} onConfirm={cancel} />
        </>;
      }}</Loadable>
    </ManagePage>
  );
}
