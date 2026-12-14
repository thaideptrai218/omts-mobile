import { Select } from "zmp-ui";
import { Loadable } from "@/components/Loadable/Loadable";
import { zoneLookup } from "@/features/farming/services/farmService";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";

/** Ô lọc danh sách theo vùng nuôi. Chuỗi rỗng là mọi vùng. Chỉ hiện ô chọn khi có từ hai vùng. */
export function ZoneFilter({ value, onChange, allowZone }: { value: string; onChange: (zoneId: string) => void; allowZone?: (zoneId: string) => boolean }) {
  const zones = useLoad(zoneLookup, [], err => `Không tải được danh sách vùng nuôi. ${errorText(err)}`);
  return (
    <Loadable data={zones.data} error={zones.error} reload={() => void zones.reload()}>
      {(all) => {
        const options = allowZone ? all.filter(z => allowZone(z.id)) : all;
        if (options.length < 2) return null;
        return (
          <Select label="Vùng nuôi" value={value || "all"} onChange={(v) => onChange(v === "all" ? "" : String(v))} closeOnSelect>
            <Select.Option value="all" title="Tất cả vùng" />
            {options.map((z) => <Select.Option key={z.id} value={z.id} title={z.name ?? z.code ?? ""} />)}
          </Select>
        );
      }}
    </Loadable>
  );
}
