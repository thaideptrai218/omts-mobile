import type { HarvestPlanOrderDraft } from "@/features/farming/models/HarvestPlan";
import { useState } from "react";
import { Button, Sheet } from "zmp-ui";

import { Empty } from "@/components/Empty/Empty";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { orderForPlan } from "@/features/farming/services/harvestPlanService";
import { mergeNeeds, needText } from "@/features/farming/utils/harvestNeeds";
import { openSalesOrders } from "@/features/sales/services/salesOrderService";
import { orderedText } from "@/features/sales/utils/salesOrderText";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { date, dateTime, num } from "@/utils/format";

/** Các đơn chọn cho kế hoạch thu hoạch: số lồng và giờ nhận hàng của từng đơn, thêm đơn và bỏ đơn. `exceptIds` là đơn đã gắn với kế hoạch nên không chọn lại. */
export function HarvestOrderList({ drafts, exceptIds, busy, onAdd, onRemove }: {
  drafts: HarvestPlanOrderDraft[];
  exceptIds: string[];
  busy: boolean;
  onAdd: (draft: HarvestPlanOrderDraft) => void;
  onRemove: (orderId: string) => void;
}) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="form">
      {drafts.map((d) => (
        <div key={d.salesOrder.id} className="card form">
          <p className="block__title">Đơn {d.salesOrder.code}</p>
          <p className="form__hint">
            {[d.salesOrder.customer?.name, ...mergeNeeds([d]).map(needText), d.plannedAt ? `nhận hàng ${dateTime(d.plannedAt)}` : null].filter(Boolean).join(" · ")}
          </p>
          <Button fullWidth size="large" variant="secondary" type="danger" disabled={busy} onClick={() => onRemove(d.salesOrder.id)}>
            Bỏ đơn này
          </Button>
        </div>
      ))}
      <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setPicking(true)}>
        {drafts.length === 0 ? "Chọn đơn" : "Thêm đơn khác"}
      </Button>
      <OrderSheet
        visible={picking}
        hiddenIds={[...exceptIds, ...drafts.map((d) => d.salesOrder.id)]}
        onClose={() => setPicking(false)}
        onPick={(draft) => {
          onAdd(draft);
          setPicking(false);
        }}
      />
    </div>
  );
}

/** Danh sách đơn còn mở để chọn. Mỗi đơn chỉ có một kế hoạch chưa hủy, nên đơn đã có kế hoạch thì báo ngay thay vì đợi lúc lưu. */
function OrderSheet({ visible, hiddenIds, onClose, onPick }: { visible: boolean; hiddenIds: string[]; onClose: () => void; onPick: (draft: HarvestPlanOrderDraft) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const close = () => {
    if (busy) return;
    setError("");
    setSearch("");
    onClose();
  };

  const pick = async (orderId: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const order = await orderForPlan(orderId);
      if (order.planCode) setError(`Đơn ${order.draft.salesOrder.code} đã có kế hoạch ${order.planCode}. Chọn đơn khác.`);
      else {
        setSearch("");
        onPick(order.draft);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={close} autoHeight mask handler swipeToClose={!busy} maskClosable={!busy} title="Chọn đơn">
      <div className="sheet-form form">
        {visible && (
          <>
            <SearchBox placeholder="Mã đơn, tên khách" onSearch={setSearch} />
            <FormError text={error} />
            {busy && <p className="form__hint" role="status">Đang đọc đơn…</p>}
            <OrderRows search={search} hiddenIds={hiddenIds} onPick={(id) => void pick(id)} />
          </>
        )}
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={close}>
          Đóng
        </Button>
      </div>
    </Sheet>
  );
}

function OrderRows({ search, hiddenIds, onPick }: { search: string; hiddenIds: string[]; onPick: (orderId: string) => void }) {
  const orders = useLoad(() => openSalesOrders(search), [search]);
  return (
    <Loadable data={orders.data} error={orders.error} reload={() => void orders.reload()}>
      {(page) => {
        const options = page.items.filter((o) => !hiddenIds.includes(o.id));
        if (options.length === 0) return <Empty icon="zi-inbox" title="Không có đơn nào để chọn" text="Chỉ chọn được đơn phiếu tạm hoặc đang giao hàng." />;
        return (
          <>
            {page.total > page.items.length && (
              <p className="form__hint">Đang hiện {num(page.items.length)} trong {num(page.total, "đơn")} đang mở. Tìm theo mã đơn hoặc tên khách để thấy đơn khác.</p>
            )}
            <Rows>
              {options.map((o) => (
                <Row
                  key={o.id}
                  title={o.customerName || "Khách lẻ"}
                  meta={[`đơn ${o.code}`, o.pickupAt ? `giao ${date(o.pickupAt)}` : null, ...o.progress.map((p) => `đặt ${orderedText(p)}`)].filter(Boolean).join(" · ")}
                  onClick={() => onPick(o.id)}
                />
              ))}
            </Rows>
          </>
        );
      }}
    </Loadable>
  );
}
