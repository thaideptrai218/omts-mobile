import type { SalesOrderFilter, SalesOrderRow } from "@/features/sales/models/SalesOrder";
import { useEffect, useState } from "react";
import { Button, useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { MetaLines } from "@/features/purchasing/components/MetaLines/MetaLines";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { listSalesOrders } from "@/features/sales/services/salesOrderService";
import { orderCustomerName, orderStatus, progressText, SOURCE_TEXT } from "@/features/sales/utils/salesOrderText";
import { useAction } from "@/hooks/useAction";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { useLoad } from "@/hooks/useLoad";
import { dateTime, money } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

const FILTERS: [SalesOrderFilter, string][] = [["open", "Đang mở"], ["completed", "Hoàn thành"], ["cancelled", "Đã hủy"], ["all", "Tất cả"]];

/** Đơn đặt hàng (`/manage/sales-orders`): đơn đang mở trước, tìm theo mã đơn hoặc khách, và nút tạo đơn mới cho người có quyền. */
export default function SalesOrdersPage() { return <SalesGate mode="orders"><OrderList /></SalesGate>; }

function OrderList() {
  const navigate = useNavigate();
  const may = useBusinessPermission();
  const [filter, setFilter] = useState<SalesOrderFilter>("open");
  const [search, setSearch] = useState("");
  const list = useLoad(() => listSalesOrders(filter, search), [filter, search]);
  const [extra, setExtra] = useState<SalesOrderRow[]>([]);
  const [page, setPage] = useState(1);
  const { busy, run } = useAction();

  useEffect(() => { setExtra([]); setPage(1); }, [list.data]);

  const loadMore = async () => {
    const next = await run(() => listSalesOrders(filter, search, page + 1));
    if (!next) return;
    setExtra((rows) => [...rows, ...next.items]);
    setPage(page + 1);
  };

  const footer = may("SALES_ORDERS", "Create")
    ? <Button fullWidth size="large" onClick={() => navigate("/manage/sales-orders/new")}>Tạo đơn mới</Button>
    : undefined;

  return (
    <ManagePage title="Đơn đặt hàng" footer={footer}>
      <SearchBox label="Tìm đơn" placeholder="Mã đơn, tên hoặc số điện thoại khách" onSearch={setSearch} />
      <p className="sales-filter-label">Lọc theo trạng thái</p>
      <Chips options={FILTERS} value={filter} onChange={setFilter} />
      <Loadable data={list.data} error={list.error} reload={() => void list.reload()}>
        {(result) => {
          const rows = [...result.items, ...extra];
          return (
            <div className="form">
              {rows.length === 0 ? (
                <Empty icon="zi-note" title={search ? "Không có đơn nào khớp với từ tìm" : "Chưa có đơn ở trạng thái này"} text="Thử chọn trạng thái khác." />
              ) : (
                <Rows>
                  {rows.map((row) => {
                    const status = orderStatus(row.statusId, row.status);
                    return (
                      <Row key={row.id} title={`${row.code} · ${orderCustomerName(row)}`}
                        meta={<MetaLines items={[
                          ["Đặt lúc", dateTime(row.orderedAt)],
                          ["Hẹn lấy hàng", row.pickupAt ? dateTime(row.pickupAt) : null],
                          ["Khách cần trả", money(row.total)],
                          ["Tiến độ", progressText(row.progress)],
                        ]} />}
                        badge={<><Badge text={status.text} tone={status.tone} /><Badge text={SOURCE_TEXT[row.source] ?? row.source} tone="neutral" /></>}
                        onClick={() => navigate(`/manage/sales-orders/${row.id}`)} />
                    );
                  })}
                </Rows>
              )}
              {rows.length < result.total && (
                <Button fullWidth variant="secondary" size="large" loading={busy} disabled={busy} onClick={() => void loadMore()}>Tải thêm</Button>
              )}
            </div>
          );
        }}
      </Loadable>
    </ManagePage>
  );
}
