import type { SeedLotFilter, SeedLotItem } from "@/features/farming/models/SeedLot";
import { useCallback, useState } from "react";
import { useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { DateRange } from "@/components/DateRange/DateRange";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { ZoneFilter } from "@/features/farming/components/ZoneFilter/ZoneFilter";
import { listSeedLots } from "@/features/farming/services/seedLotService";
import { SEED_LOT_FILTERS, seedLotLabel, seedLotLeft, seedLotMeta } from "@/features/farming/utils/seedLotText";
import { usePaged } from "@/hooks/usePaged";

/** Lô giống: mọi lô đã nhập, còn bao nhiêu và đang ở đâu (kho, khu ươm, đã thả). */
export default function SeedLotsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<SeedLotFilter>("left");
  const [zoneId, setZoneId] = useState("");
  const [search, setSearch] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const list = usePaged<SeedLotItem>(useCallback((page) => listSeedLots({ filter, zoneId, search, from: range.from, to: range.to }, page), [filter, zoneId, search, range]));

  return (
    <ManagePage title="Lô giống">
      <div className="card form">
        <SearchBox placeholder="Mã lô, mã phiếu, tên giống" onSearch={setSearch} />
        <ZoneFilter value={zoneId} onChange={setZoneId} />
        <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
      </div>
      <Chips options={SEED_LOT_FILTERS} value={filter} onChange={setFilter} />
      <PagedList list={list} unit="lô" emptyIcon="zi-inbox" emptyTitle="Không có lô giống nào" emptyText="Lô giống có sau khi phiếu nhập giống hoàn thành.">
        {(lot) => <Row key={lot.id} title={lot.seedLotCode} meta={seedLotMeta(lot)} value={seedLotLeft(lot)} badge={<Badge {...seedLotLabel(lot.state)} />}
          onClick={() => navigate(`/manage/seed-lots/${lot.id}`)} />}
      </PagedList>
    </ManagePage>
  );
}
