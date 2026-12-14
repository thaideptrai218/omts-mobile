import type { OrderCustomer } from "@/features/sales/models/SalesOrder";
import { useState } from "react";
import { Button } from "zmp-ui";

import { Chips } from "@/components/Chips/Chips";
import { Loadable } from "@/components/Loadable/Loadable";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { listCustomers } from "@/features/customers/services/customerService";
import { useLoad } from "@/hooks/useLoad";

type Kind = "profile" | "walkIn";
type Choice = { walkIn: boolean; customer: OrderCustomer | null };

/**
 * Khách của đơn, như ô khách hàng của form "Đặt hàng" trên web: khách có hồ sơ (tìm theo tên, mã, số điện thoại, chỉ hồ sơ đang dùng)
 * hoặc Khách lẻ (không có hồ sơ). Khách lẻ phải được chọn rõ ràng, không tự coi là khách lẻ khi chưa chọn ai.
 */
export default function OrderCustomerPicker({ walkIn, customer, disabled, locked, onChange }: Choice & {
  disabled?: boolean;
  /** Đơn đã có hóa đơn hoặc tiền ứng: không đổi khách được. */
  locked?: boolean;
  onChange: (choice: Choice) => void;
}) {
  const kind: Kind = walkIn ? "walkIn" : "profile";
  if (locked) {
    return (
      <div className="card form">
        <p className="weighing-lot__title">{walkIn || !customer ? "Khách lẻ" : customer.name}</p>
        <p className="form__hint">Đơn đã có hóa đơn hoặc tiền ứng nên không đổi khách được.</p>
      </div>
    );
  }
  return (
    <div className="form">
      <Chips<Kind> options={[["profile", "Khách có hồ sơ"], ["walkIn", "Khách lẻ"]]} value={kind} onChange={(next) => { if (!disabled) onChange({ walkIn: next === "walkIn", customer: null }); }} />
      {walkIn ? (
        <p className="card form">Khách lẻ: không cần hồ sơ khách hàng. Đơn của khách lẻ không nhận tiền trả trước.</p>
      ) : customer ? (
        <div className="card form">
          <p className="weighing-lot__title">{customer.name}</p>
          <p>{customer.code} · {customer.phone || "Chưa có số điện thoại"}</p>
          <Button fullWidth variant="secondary" size="large" disabled={disabled} onClick={() => onChange({ walkIn: false, customer: null })}>Đổi khách hàng</Button>
        </div>
      ) : (
        <CustomerSearch onPick={(picked) => onChange({ walkIn: false, customer: picked })} />
      )}
    </div>
  );
}

/** Tìm hồ sơ khách hàng đang dùng; chưa gõ gì thì hiện các hồ sơ đầu danh sách. */
export function CustomerSearch({ onPick, emptyText = "Không có khách hàng đang dùng khớp với từ tìm. Khách chưa có hồ sơ thì chọn Khách lẻ, hoặc thêm hồ sơ ở mục Khách hàng." }: {
  onPick: (customer: OrderCustomer) => void;
  emptyText?: string;
}) {
  const [search, setSearch] = useState("");
  const found = useLoad(() => listCustomers({ search: search || undefined, status: "InUse", pageSize: 20 }), [search]);
  return (
    <>
      <SearchBox label="Tìm khách hàng" placeholder="Tên, mã hoặc số điện thoại" onSearch={setSearch} />
      <Loadable data={found.data} error={found.error} reload={() => void found.reload()}>
        {(page) => page.items.length ? (
          <Rows>
            {page.items.map((c) => (
              <Row key={c.id} title={c.name} meta={`${c.code} · ${c.phoneNumber || "Chưa có số điện thoại"}`}
                onClick={() => onPick({ id: c.id, code: c.code, name: c.name, phone: c.phoneNumber })} />
            ))}
          </Rows>
        ) : (
          <p className="form__hint">{emptyText}</p>
        )}
      </Loadable>
    </>
  );
}
