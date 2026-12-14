import { useState } from "react";
import { Button } from "zmp-ui";

import DateField from "@/components/DateField/DateField";
import { date } from "@/utils/format";

/**
 * Lọc danh sách theo khoảng ngày. Mặc định chỉ là một dòng nút để danh sách không bị đẩy xuống; bấm mới hiện hai ô ngày.
 * Chuỗi rỗng là không giới hạn đầu đó.
 */
export function DateRange({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
  const [open, setOpen] = useState(false);
  const active = !!from || !!to;
  const summary = active ? `${from ? `từ ${date(from)}` : ""}${from && to ? " " : ""}${to ? `đến ${date(to)}` : ""}` : "tất cả";
  if (!open) return <Button fullWidth variant="tertiary" onClick={() => setOpen(true)}>Lọc theo ngày: {summary}</Button>;
  return <>
    <DateField label="Từ ngày" value={from || null} onChange={(value) => onChange(value, to && value > to ? "" : to)} />
    <DateField label="Đến ngày" value={to || null} onChange={(value) => onChange(from && value < from ? "" : from, value)} />
    <Button fullWidth variant="tertiary" onClick={() => { onChange("", ""); setOpen(false); }}>{active ? "Bỏ lọc ngày" : "Đóng lọc ngày"}</Button>
  </>;
}
