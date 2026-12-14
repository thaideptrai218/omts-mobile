import type { NurseryBatchItem, NurseryFilter } from "@/features/farming/models/Nursery";
import { useCallback, useState } from "react";
import { Button, useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { DateRange } from "@/components/DateRange/DateRange";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { ZoneFilter } from "@/features/farming/components/ZoneFilter/ZoneFilter";
import { listNurseryBatches } from "@/features/farming/services/nurseryService";
import { NURSERY_FILTERS, nurseryMeta, nurseryStatus } from "@/features/farming/utils/nurseryText";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { usePaged } from "@/hooks/usePaged";

/** Ươm giống (NURSERY-02): các đợt ươm của vùng, từ lúc lấy giống trong kho đến khi thả hết. */
export default function NurseryPage() {
  const navigate = useNavigate();
  const can = useBusinessPermission();
  const [filter, setFilter] = useState<NurseryFilter>("all");
  const [zoneId, setZoneId] = useState("");
  const [search, setSearch] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const list = usePaged<NurseryBatchItem>(useCallback((page) => listNurseryBatches(filter, zoneId, search, range.from, range.to, page), [filter, zoneId, search, range]));

  return (
    <ManagePage title="Ươm giống" footer={can("CULTIVATION_CYCLES", "Create")
      ? <Button fullWidth size="large" onClick={() => navigate("/manage/nursery/new")}>Bắt đầu ươm</Button> : undefined}>
      <div className="card form">
        <SearchBox placeholder="Mã đợt, lô giống, nhà cung cấp" onSearch={setSearch} />
        <ZoneFilter value={zoneId} onChange={setZoneId} />
        <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
      </div>
      <Chips options={NURSERY_FILTERS} value={filter} onChange={setFilter} />
      <PagedList list={list} unit="đợt ươm" emptyIcon="zi-inbox" emptyTitle="Chưa có đợt ươm nào" emptyText="Đợt ươm được ghi từ kế hoạch ngày làm Ươm giống.">
        {(b) => <Row key={b.id} title={`${b.code} · ${b.zoneName}`} meta={nurseryMeta(b)} badge={<Badge {...nurseryStatus(b)} />}
          onClick={() => navigate(`/manage/nursery/${b.id}`)} />}
      </PagedList>
    </ManagePage>
  );
}
