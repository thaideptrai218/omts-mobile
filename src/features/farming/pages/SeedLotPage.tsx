import { Button, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { getSeedLot } from "@/features/farming/services/seedLotService";
import { canNurse, seedLotEvents, seedLotKg, seedLotLabel } from "@/features/farming/utils/seedLotText";
import { lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { date, num } from "@/utils/format";

/** Một lô giống: nhập bao nhiêu, đã ươm, thả, hao hụt bao nhiêu, thu được bao nhiêu kg, và lịch sử. */
export default function SeedLotPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const can = useBusinessPermission();
  const loaded = useLoad(() => getSeedLot(id), [id]);

  return (
    <ManagePage title={loaded.data ? `Lô giống ${loaded.data.seedLotCode}` : "Lô giống"}>
      <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>{(lot) => {
        const qty = (n: number) => num(n, lot.unitName);
        const some = (n: number) => (n > 0 ? qty(n) : null);
        const seesLots = can("HARVESTS", "View");
        return <>
          <Facts items={[
            ["Trạng thái", <Badge key="state" {...seedLotLabel(lot.state)} />],
            ["Giống", lot.item.name],
            ["Loại hàu", lot.product?.name],
            ["Nhà cung cấp", lot.supplier.name],
            ["Ngày nhập", date(lot.receivedAt)],
            ["Đã nhập", qty(lot.receivedQty)],
            ["Trong khu ươm", some(lot.nursingQty)],
            ["Hao hụt khi ươm", some(lot.nurseryLossQty)],
            ["Đã thả nuôi", some(lot.seededQty)],
            ["Đã trả nhà cung cấp", some(lot.returnedQty)],
            ["Xuất khác", some(lot.issuedOtherQty)],
            ["Còn trong kho", qty(lot.availableQty)],
            ["Đã thu hoạch", seedLotKg(lot, lot.harvestedKg)],
            ["Đã bán", seedLotKg(lot, lot.soldKg)],
            ["Khách trả lại", seedLotKg(lot, lot.returnedFromSaleKg)],
          ]} />
          {canNurse(lot) && can("CULTIVATION_CYCLES", "Create") && <div className="button-stack">
            <Button fullWidth size="large" onClick={() => navigate(`/manage/nursery/new?seedLot=${encodeURIComponent(lot.id)}`)}>Đem ươm lô này</Button>
          </div>}
          {lot.cycles.length > 0 && <Section title="Chu kỳ nuôi dùng lô này">
            <Rows>{lot.cycles.map((c) => <Row key={c.id} title={`Bè ${c.raftCode}`} meta={`vùng ${c.zoneCode}`}
              onClick={can("CULTIVATION_CYCLES", "View") ? () => navigate(`/manage/cycles/${c.id}`) : undefined} />)}</Rows>
          </Section>}
          {lot.harvestLots.length > 0 && <Section title="Lô hàu thu được">
            <Rows>{lot.harvestLots.map((h) => <Row key={h.id} title={`Lô ${h.lotCode}`} badge={<Badge {...lotStatusLabel(h.statusId, "")} />}
              value={h.weighedKg !== null ? num(h.weighedKg, "kg") : `khoảng ${num(h.estimatedKg, "kg")}`}
              onClick={seesLots ? () => navigate(`/manage/harvest-lots/${h.id}`) : undefined} />)}</Rows>
          </Section>}
          <Section title="Lịch sử lô giống">
            <Rows>{seedLotEvents(lot).map((e) => <Row key={e.key} title={e.title} meta={`${e.detail} · ${date(e.at)}`} onClick={e.to ? () => navigate(e.to!) : undefined} />)}</Rows>
          </Section>
        </>;
      }}</Loadable>
    </ManagePage>
  );
}
