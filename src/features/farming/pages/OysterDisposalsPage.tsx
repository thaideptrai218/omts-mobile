import type { DisposalFilter, DisposalItem } from "@/features/farming/models/OysterDisposal";
import { useCallback, useState } from "react";
import { Button, useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { DateRange } from "@/components/DateRange/DateRange";
import { Facts } from "@/components/Facts/Facts";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { ZoneFilter } from "@/features/farming/components/ZoneFilter/ZoneFilter";
import { listDisposals } from "@/features/farming/services/oysterDisposalService";
import { DISPOSAL_FILTERS, disposalLabel, disposalMeta } from "@/features/farming/utils/oysterDisposal";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { usePaged } from "@/hooks/usePaged";
import { num } from "@/utils/format";

/** Xuất hủy hàu: các phiếu ghi hàu hư hỏng, bỏ đi của những vùng được xem. */
export default function OysterDisposalsPage() {
  const navigate = useNavigate();
  const can = useBusinessPermission();
  const [filter, setFilter] = useState<DisposalFilter>("All");
  const [zoneId, setZoneId] = useState("");
  const [search, setSearch] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [totalKg, setTotalKg] = useState(0);
  const list = usePaged<DisposalItem>(useCallback(async (page) => {
    const found = await listDisposals({ filter, zoneId, search, from: range.from, to: range.to }, page);
    setTotalKg(found.summary.totalKg);
    return found;
  }, [filter, zoneId, search, range]));

  return (
    <ManagePage title="Xuất hủy hàu"
      footer={can("PRODUCT_DISPOSALS", "Create") ? <Button fullWidth size="large" onClick={() => navigate("/manage/disposals/new")}>Lập phiếu xuất hủy</Button> : undefined}>
      <div className="card form">
        <SearchBox placeholder="Mã phiếu, lý do, ghi chú" onSearch={setSearch} />
        <ZoneFilter value={zoneId} onChange={setZoneId} />
        <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
      </div>
      <Chips options={DISPOSAL_FILTERS} value={filter} onChange={setFilter} />
      {totalKg > 0 && <Facts items={[["Tổng kg đã xuất hủy", num(totalKg, "kg")]]} />}
      <PagedList list={list} unit="phiếu" emptyIcon="zi-inbox" emptyTitle="Chưa có phiếu xuất hủy nào" emptyText="Lập phiếu khi hàu của lô bị hư hỏng, phải bỏ đi.">
        {(item) => <Row key={item.id} title={item.code} meta={disposalMeta(item)} value={num(item.totalKg, "kg")} badge={<Badge {...disposalLabel(item.statusId)} />}
          onClick={() => navigate(`/manage/disposals/${item.id}`)} />}
      </PagedList>
    </ManagePage>
  );
}
