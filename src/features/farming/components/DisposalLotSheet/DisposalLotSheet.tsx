import type { HarvestLotItem, LotFilter } from "@/features/farming/models/HarvestLot";
import { useCallback, useState } from "react";
import { Button, Sheet } from "zmp-ui";

import { Chips } from "@/components/Chips/Chips";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { listHarvestLots } from "@/features/farming/services/harvestLotService";
import { lotMeta } from "@/features/farming/utils/harvestLotText";
import { usePaged } from "@/hooks/usePaged";
import { num } from "@/utils/format";

const FILTERS: [LotFilter, string][] = [["open", "Đang bán"], ["reopened", "Mở lại"]];

/** Chọn lô của vùng để xuất hủy: chỉ lô đã cân và chưa đóng mới còn hàng. */
export function DisposalLotSheet({ visible, zoneId, busy, onClose, onPick }: { visible: boolean; zoneId: string; busy: boolean; onClose: () => void; onPick: (lotId: string) => void }) {
  return <Sheet visible={visible} onClose={onClose} autoHeight mask handler swipeToClose title="Chọn lô cần xuất hủy">
    <div className="sheet-form form">
      {visible && <LotList zoneId={zoneId} busy={busy} onPick={onPick} />}
      <Button fullWidth size="large" variant="secondary" onClick={onClose}>Đóng</Button>
    </div>
  </Sheet>;
}

function LotList({ zoneId, busy, onPick }: { zoneId: string; busy: boolean; onPick: (lotId: string) => void }) {
  const [filter, setFilter] = useState<LotFilter>("open");
  const [search, setSearch] = useState("");
  const list = usePaged<HarvestLotItem>(useCallback((page) => listHarvestLots({ filter, zoneId, search, from: "", to: "" }, page), [filter, zoneId, search]));
  return <>
    <SearchBox placeholder="Mã lô, mã bè" onSearch={setSearch} />
    <Chips options={FILTERS} value={filter} onChange={setFilter} />
    <PagedList list={list} unit="lô" emptyIcon="zi-inbox" emptyTitle="Không có lô nào" emptyText="Vùng này chưa có lô nào còn hàng ở mục đang chọn.">
      {(lot) => <Row key={lot.id} title={`${lot.lotCode} · bè ${lot.raftCode}`} meta={lotMeta(lot)} value={`còn ${num(lot.figures.remainingKg, "kg")}`}
        onClick={busy || lot.figures.remainingKg <= 0 ? undefined : () => onPick(lot.id)} />}
    </PagedList>
  </>;
}
