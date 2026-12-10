import type { SalesOrderOption } from "@/features/sales/models/SalesOrder";
import { ReactNode, useEffect, useState } from "react";
import { Button, Sheet } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { openSalesOrders, planOrderIds } from "@/features/sales/services/salesOrderService";
import { progressText } from "@/features/sales/utils/salesOrderText";
import { useLoad } from "@/hooks/useLoad";
import { date, num } from "@/utils/format";

const customerOf = (order: SalesOrderOption) => order.customerName || "Khách lẻ";

/**
 * Chọn đơn cho một phiếu cân (chỉ Chủ HTX): các đơn còn mở, đơn của kế hoạch thu hoạch của lô nằm trên cùng. Bấm một đơn thì hỏi lại (`message` nói hệ quả) rồi mới lưu;
 * chọn nhầm thì quay lại danh sách. Trang lưu xong hoặc lỗi thì tự đóng sheet. Backend kiểm tra lại đơn.
 */
export function OrderPickSheet({ visible, lotId, title, confirmText, message, exceptId, busy, onClose, onPick }: {
  visible: boolean;
  lotId: string;
  title: string;
  confirmText: string;
  message: (order: string) => ReactNode;
  /** Đơn đang gắn với phiếu: không liệt kê. */
  exceptId?: string | null;
  busy: boolean;
  onClose: () => void;
  onPick: (orderId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<SalesOrderOption | null>(null);

  useEffect(() => {
    if (!visible) return;
    setSearch("");
    setPicked(null);
  }, [visible]);

  const label = picked ? `${customerOf(picked)} · đơn ${picked.code}` : "";
  return (
    <Sheet visible={visible} onClose={() => { if (!busy) onClose(); }} autoHeight mask handler swipeToClose={!busy} maskClosable={!busy} title={title}>
      <div className="sheet-form form">
        {picked ? (
          <>
            <div className="form__intro">{message(label)}</div>
            <div className="sheet-actions">
              <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => onPick(picked.id)}>{confirmText}</Button>
              <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setPicked(null)}>Chọn đơn khác</Button>
            </div>
          </>
        ) : visible && (
          <>
            <SearchBox placeholder="Mã đơn, tên khách" onSearch={setSearch} />
            <OrderList lotId={lotId} search={search} exceptId={exceptId ?? null} onPick={setPicked} />
            <Button fullWidth size="large" variant="secondary" onClick={onClose}>Đóng</Button>
          </>
        )}
      </div>
    </Sheet>
  );
}

function OrderList({ lotId, search, exceptId, onPick }: { lotId: string; search: string; exceptId: string | null; onPick: (order: SalesOrderOption) => void }) {
  // Không đọc được kế hoạch của lô thì chỉ mất thứ tự ưu tiên, danh sách đơn vẫn dùng được.
  const plan = useLoad(() => planOrderIds(lotId).catch((): string[] => []), [lotId]);
  const orders = useLoad(() => openSalesOrders(search), [search]);
  return (
    <Loadable data={plan.data && orders.data} error={orders.error} reload={() => void orders.reload()}>
      {(page) => {
        const ofPlan = new Set(plan.data);
        const options = page.items.filter((o) => o.id !== exceptId).sort((a, b) => Number(ofPlan.has(b.id)) - Number(ofPlan.has(a.id)));
        if (options.length === 0) return <Empty icon="zi-inbox" title="Không có đơn nào đang mở" text="Chỉ chọn được đơn phiếu tạm hoặc đang giao hàng." />;
        return (
          <>
            {page.total > page.items.length && <p className="form__hint">Đang hiện {num(page.items.length)} trong {num(page.total, "đơn")} đang mở. Tìm theo mã đơn hoặc tên khách để thấy đơn khác.</p>}
            <Rows>
              {options.map((order) => (
                <Row
                  key={order.id}
                  title={customerOf(order)}
                  meta={[
                    `đơn ${order.code}`,
                    order.pickupAt ? `giao ${date(order.pickupAt)}` : null,
                    progressText(order.progress),
                  ].filter(Boolean).join(" · ")}
                  badge={ofPlan.has(order.id) ? <Badge text="Đơn của kế hoạch thu hoạch" tone="success" /> : undefined}
                  onClick={() => onPick(order)}
                />
              ))}
            </Rows>
          </>
        );
      }}
    </Loadable>
  );
}
