import { Select } from "zmp-ui";
import { zoneLookup } from "@/features/farming/services/farmService";
import { useLoad } from "@/hooks/useLoad";

/** Ô lọc danh sách theo vùng nuôi; chuỗi rỗng là mọi vùng. Chỉ có một vùng (hoặc chưa tải được) thì không hiện ô. */
export function ZoneFilter({ value, onChange, allowZone }: { value: string; onChange: (zoneId: string) => void; allowZone?: (zoneId: string) => boolean }) {
  const zones = (useLoad(zoneLookup, []).data ?? []).filter(z => !allowZone || allowZone(z.id));
  if (zones.length < 2) return null;
  return <Select label="Vùng nuôi" value={value || "all"} onChange={(v) => onChange(v === "all" ? "" : String(v))} closeOnSelect>
    <Select.Option value="all" title="Tất cả vùng" />
    {zones.map((z) => <Select.Option key={z.id} value={z.id} title={z.name ?? z.code ?? ""} />)}
  </Select>;
}
