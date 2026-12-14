import type { PurchaseReceiptStatusFilter as Filter, ReceiptRow } from "@/features/purchasing/models/PurchaseReceipt";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { Button, useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { date, money } from "@/utils/format";
import { statusLabel } from "@/utils/labels";
import { hasPermissionAction } from "@/utils/permissionAction";
import { MetaLines } from "@/features/purchasing/components/MetaLines/MetaLines";
import { RECEIPT_CANCELLED, RECEIPT_COMPLETED, RECEIPT_DRAFT, searchReceipts } from "@/features/purchasing/services/purchasingService";
import { receiptRemaining } from "@/features/purchasing/utils/receiptMoney";
import "@/features/purchasing/styles/purchasing.scss";

const STATUS_OF: Record<Filter, number | null> = {
  all: null,
  draft: RECEIPT_DRAFT,
  completed: RECEIPT_COMPLETED,
  cancelled: RECEIPT_CANCELLED,
};

const PAGE_SIZE = 20;

/**
 * Phiếu nhập giống, vật tư trong kỳ backend chọn sẵn: tổng nhập của phiếu hoàn tất, trả hàng trong kỳ và số còn lại; lọc
 * theo trạng thái, tải thêm từng trang. Phiếu hoàn tất còn phải trả thì có nhãn số tiền còn nợ.
 */
function PurchasesPage() {
  const navigate = useNavigate();
  const permissions = useAtomValue(permissionsAtom);
  const canCreate = hasPermissionAction(permissions, "PURCHASE_RECEIPTS", "Create")
    && hasPermissionAction(permissions, "SUPPLIERS", "View");
  const [filter, setFilter] = useState<Filter>("all");
  const { data, error, reload } = useLoad(() => searchReceipts({ statusId: STATUS_OF[filter], pageSize: PAGE_SIZE }), [filter]);
  const [extra, setExtra] = useState<ReceiptRow[]>([]);
  const [page, setPage] = useState(1);
  const { busy, run } = useAction();

  useEffect(() => {
    setExtra([]);
    setPage(1);
  }, [data]);

  const loadMore = async () => {
    const next = await run(() => searchReceipts({ statusId: STATUS_OF[filter], page: page + 1, pageSize: PAGE_SIZE }));
    if (!next) return;
    setExtra((rows) => [...rows, ...next.page.items]);
    setPage(page + 1);
  };

  return (
    <ManagePage
      title="Phiếu nhập"
      footer={canCreate ? (
        <Button fullWidth size="large" onClick={() => navigate("/manage/purchases/new")}>
          Lập phiếu nhập
        </Button>
      ) : undefined}
    >
      <Chips
        options={[
          ["all", "Tất cả"],
          ["draft", "Nháp"],
          ["completed", "Hoàn tất"],
          ["cancelled", "Đã hủy"],
        ]}
        value={filter}
        onChange={setFilter}
      />
      <Loadable data={data} error={error} reload={() => void reload()}>
        {(result) => {
          const rows = [...result.page.items, ...extra];
          return (
            <div className="form">
              <p className="form__hint">
                Từ {date(result.from)} đến {date(result.to)} · {result.totals.count} phiếu
              </p>
              <div className="summary summary--money">
                <div className="summary__cell">
                  <span className="summary__label">Tiền hàng đã nhập</span>
                  <span className="summary__value">{money(result.totals.receiptsTotal)}</span>
                </div>
                <div className="summary__cell">
                  <span className="summary__label">Trả hàng</span>
                  <span className="summary__value">{money(result.totals.returnsTotal)}</span>
                </div>
                <div className="summary__cell">
                  <span className="summary__label">Còn lại</span>
                  <span className="summary__value">{money(result.totals.netTotal)}</span>
                </div>
              </div>
              {rows.length === 0 ? (
                <Empty icon="zi-file" title="Không có phiếu nhập nào" text="Thử chọn trạng thái khác." />
              ) : (
                <Rows>
                  {rows.map((r) => {
                    const st = statusLabel(r.status);
                    const remaining = r.statusId === RECEIPT_COMPLETED ? receiptRemaining(r) : 0;
                    return (
                      <Row
                        key={r.id}
                        title={r.code}
                        meta={
                          <MetaLines
                            items={[
                              ["Ngày nhập", date(r.receiptDate)],
                              ["Nhà cung cấp", r.supplier.name],
                              ["Vùng nuôi", r.zone ? (r.zone.code ?? r.zone.name) : null],
                              ["Số dòng hàng", String(r.itemCount)],
                              ["Phải trả", money(r.payable)],
                              ["Trả hàng", r.returnCodes.length > 0 ? r.returnCodes.join(", ") : null],
                            ]}
                          />
                        }
                        badge={
                          <>
                            <Badge text={st.text} tone={st.tone} />
                            {remaining > 0 && <Badge text={`Còn nợ ${money(remaining)}`} tone="danger" />}
                          </>
                        }
                        onClick={() => navigate(`/manage/purchases/${r.id}`)}
                      />
                    );
                  })}
                </Rows>
              )}
              {rows.length < result.page.total && (
                <Button fullWidth variant="secondary" size="large" loading={busy} disabled={busy} onClick={() => void loadMore()}>
                  Tải thêm
                </Button>
              )}
            </div>
          );
        }}
      </Loadable>
    </ManagePage>
  );
}

export default PurchasesPage;
