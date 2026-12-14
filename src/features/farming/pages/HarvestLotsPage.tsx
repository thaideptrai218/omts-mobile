import type { HarvestLotItem, HarvestLotTotals, LotFilter } from "@/features/farming/models/HarvestLot";
import { useCallback, useState } from "react";
import { useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { DateRange } from "@/components/DateRange/DateRange";
import { Facts } from "@/components/Facts/Facts";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { ZoneFilter } from "@/features/farming/components/ZoneFilter/ZoneFilter";
import { listHarvestLots } from "@/features/farming/services/harvestLotService";
import { LOT_FILTERS, lotMeta, lotValue } from "@/features/farming/utils/harvestLotText";
import { lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { usePaged } from "@/hooks/usePaged";
import { num } from "@/utils/format";

/** Lô thu hoạch: mọi lô đã thu của các vùng được xem, số kg đã bán và còn lại. Lô mới được ghi từ kế hoạch thu hoạch. */
export default function HarvestLotsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<LotFilter>("all");
  const [zoneId, setZoneId] = useState("");
  const [search, setSearch] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [totals, setTotals] = useState<HarvestLotTotals | null>(null);
  const list = usePaged<HarvestLotItem>(useCallback(async (page) => {
    const found = await listHarvestLots({ filter, zoneId, search, from: range.from, to: range.to }, page);
    setTotals(found.total > 0 ? found.totals : null);
    return found;
  }, [filter, zoneId, search, range]));

  return (
    <ManagePage title="Lô thu hoạch">
      <div className="card form">
        <SearchBox placeholder="Mã lô, mã bè" onSearch={setSearch} />
        <ZoneFilter value={zoneId} onChange={setZoneId} />
        <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
      </div>
      <Chips options={LOT_FILTERS} value={filter} onChange={setFilter} />
      {totals && <Facts items={[
        ["Số lồng đã thu", num(totals.cageCount, "lồng")],
        ["Kg đã cân", num(totals.weighedKg, "kg")],
        ["Đã bán", num(totals.soldKg, "kg")],
        ["Còn lại", num(totals.remainingKg, "kg")],
        ["Hao hụt", totals.lostKg ? num(totals.lostKg, "kg") : null],
      ]} />}
      <PagedList list={list} unit="lô" emptyIcon="zi-inbox" emptyTitle="Chưa có lô thu hoạch nào" emptyText="Lô được ghi khi thu hoạch theo kế hoạch thu hoạch.">
        {(lot) => <Row key={lot.id} title={`${lot.lotCode} · bè ${lot.raftCode}`} meta={lotMeta(lot)} value={lotValue(lot)}
          badge={<Badge {...lotStatusLabel(lot.statusId, lot.status)} />} onClick={() => navigate(`/manage/harvest-lots/${lot.id}`)} />}
      </PagedList>
    </ManagePage>
  );
}
