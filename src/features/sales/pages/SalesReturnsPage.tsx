import type { SalesReturnRow } from "@/features/sales/models/SalesReturn";
import { useCallback, useState } from "react";
import { Button, useNavigate } from "zmp-ui";

import { Chips } from "@/components/Chips/Chips";
import FormError from "@/components/FormError/FormError";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { SalesReturnBadge } from "@/features/sales/components/SalesReturnBadge/SalesReturnBadge";
import { listSalesReturns } from "@/features/sales/services/salesReturnService";
import { SALES_RETURN_STATUS } from "@/features/sales/utils/salesReturn";
import { usePaged } from "@/hooks/usePaged";
import { date, money, num } from "@/utils/format";

type Filter = "all" | keyof typeof SALES_RETURN_STATUS;
const FILTERS: [Filter, string][] = [["all", "Tất cả"], ["recorded", "Đã ghi nhận"], ["cancelled", "Đã hủy"]];

/** CLAIM-03: danh sách phiếu của HTX, theo phạm vi vùng máy chủ cho người dùng xem. */
export default function SalesReturnsPage() {
  return <SalesGate mode="return-view"><ReturnsScreen /></SalesGate>;
}

function ReturnsScreen() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  return (
    <ManagePage title="Phiếu trả hàng bán">
      <SearchBox label="Tìm phiếu trả hàng" placeholder="Mã phiếu, hóa đơn hoặc khách hàng" onSearch={setSearch} />
      <Chips options={FILTERS} value={filter} onChange={setFilter} />
      <ReturnList key={JSON.stringify([filter, search])} search={search} statusId={filter === "all" ? undefined : SALES_RETURN_STATUS[filter]} />
    </ManagePage>
  );
}

function ReturnList({ search, statusId }: { search: string; statusId?: number }) {
  const navigate = useNavigate();
  const list = usePaged<SalesReturnRow>(useCallback((page) => listSalesReturns(page, search, statusId), [search, statusId]));
  return (
    <>
      {list.items && list.error && (
        <div className="card form">
          <FormError text={list.error} />
          <Button fullWidth size="large" variant="secondary" disabled={list.loading} onClick={list.reload}>Tải lại danh sách</Button>
        </div>
      )}
      <PagedList list={list} unit="phiếu trả hàng" emptyIcon="zi-note" emptyTitle="Không có phiếu trả hàng phù hợp">
        {(row) => <Row key={row.id} title={row.code} meta={
          <>
            {row.invoiceCode} · {date(row.returnDate)}{row.zoneCode ? ` · ${row.zoneCode}` : ""}
            {row.customer && <><br />{row.customer.name}</>}
            <br />{money(row.value)} · {num(row.backForSaleKg + row.discardedKg, "kg")}
          </>
        } badge={<SalesReturnBadge statusId={row.statusId} />} onClick={() => navigate(`/manage/invoices/returns/${row.id}`)} />}
      </PagedList>
    </>
  );
}
