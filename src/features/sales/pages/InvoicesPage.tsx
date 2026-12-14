import type { SalesInvoiceFilter, SalesInvoiceRow } from "@/features/sales/models/SalesInvoice";
import { useAtomValue } from "jotai";
import { useCallback, useState } from "react";
import { Button, useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { hasFunction } from "@/features/auth/services/permissionsService";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { INVOICE_STATUS, listInvoices } from "@/features/sales/services/invoiceService";
import { hasSalesReturnPermission } from "@/features/sales/utils/salesReturn";
import { usePaged } from "@/hooks/usePaged";
import { dateTime, money } from "@/utils/format";

const FILTERS: [SalesInvoiceFilter, string][] = [["all", "Tất cả"], ["unpaid", "Chưa trả đủ"], ["cancelled", "Đã hủy"]];

/** Hóa đơn bán (`/manage/invoices`): mới nhất trước, tìm theo mã hóa đơn. Hóa đơn mới lập từ màn chi tiết của đơn đặt hàng. */
export default function InvoicesPage() { return <SalesGate mode="invoice-list"><InvoicesScreen /></SalesGate>; }

function InvoicesScreen() {
  const navigate = useNavigate();
  const permissions = useAtomValue(permissionsAtom);
  return (
    <ManagePage title="Hóa đơn bán">
      <div className="form">
        {hasSalesReturnPermission(permissions, "View") && (
          <Button fullWidth size="large" variant="secondary" onClick={() => navigate("/manage/invoices/returns")}>Phiếu trả hàng bán</Button>
        )}
        {(permissions?.isCooperativeOwner || hasFunction(permissions, "SALES_INVOICES")) && <div><InvoiceList /></div>}
      </div>
    </ManagePage>
  );
}

function InvoiceList() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<SalesInvoiceFilter>("all");
  const [search, setSearch] = useState("");
  const list = usePaged<SalesInvoiceRow>(useCallback((page) => listInvoices(filter, search, page), [filter, search]));
  return (
    <>
      <SearchBox label="Tìm hóa đơn" placeholder="Mã hóa đơn" onSearch={setSearch} />
      <Chips options={FILTERS} value={filter} onChange={setFilter} />
      <PagedList list={list} unit="hóa đơn" emptyIcon="zi-note" emptyTitle="Chưa có hóa đơn nào" emptyText="Hóa đơn được lập từ đơn đặt hàng.">
        {(row) => <Row key={row.id} title={`${row.code} · ${row.customer?.name ?? "Khách lẻ"}`} meta={`${dateTime(row.invoicedAt)}${row.salesOrder ? ` · đơn ${row.salesOrder.code}` : ""}`}
          value={money(row.total)} badge={<InvoiceBadge row={row} />} onClick={() => navigate(`/manage/invoices/${row.id}`)} />}
      </PagedList>
    </>
  );
}

function InvoiceBadge({ row }: { row: SalesInvoiceRow }) {
  if (row.statusId === INVOICE_STATUS.cancelled) return <Badge text="Đã hủy" tone="neutral" />;
  return row.isPaid ? <Badge text="Đã trả đủ" tone="success" /> : <Badge text={`Còn ${money(row.unpaidAmount)}`} tone="warning" />;
}
