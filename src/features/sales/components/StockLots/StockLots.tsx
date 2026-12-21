import { Checkbox } from "zmp-ui";
import { Loadable } from "@/components/Loadable/Loadable";
import { Section } from "@/components/Section/Section";
import type { StockLot } from "@/features/sales/utils/stockLots";
import { date, num } from "@/utils/format";

/** Lô còn dư của sản phẩm trong yêu cầu: Chủ HTX chọn lô để nhận đơn mà không lập kế hoạch thu hoạch mới. */
export default function StockLots({ lots, error, reload, neededKg, chosen, busy, onChoose }: {
  lots: StockLot[] | null; error: string; reload: () => void; neededKg: number | null; chosen: string[]; busy: boolean; onChoose: (ids: string[]) => void;
}) {
  return (
    <Section title="Bán từ lô còn dư">
      <Loadable data={lots} error={error} reload={reload}>
        {(rows) => rows.length === 0 ? <p className="form__hint">Không có lô đã cân nào còn dư sản phẩm này.</p> : (
          <div className="card form">
            <p>Lô còn dư: <strong>{num(rows.reduce((sum, lot) => sum + lot.freeKg, 0), "kg")}</strong></p>
            {rows.map((lot) => (
              <Checkbox key={lot.id} className="sales-option" value={lot.id} checked={chosen.includes(lot.id)} disabled={busy}
                onChange={(e) => onChoose(e.target.checked ? [...chosen, lot.id] : chosen.filter((id) => id !== lot.id))}>
                {lot.lotCode} · thu {date(lot.harvestDate)} · {num(lot.freeKg, "kg")}
              </Checkbox>
            ))}
            <p className="form__hint">
              Đã chọn {num(rows.filter((lot) => chosen.includes(lot.id)).reduce((sum, lot) => sum + lot.freeKg, 0), "kg")}{neededKg === null ? "" : `, cần khoảng ${num(neededKg, "kg")}`}.
            </p>
          </div>
        )}
      </Loadable>
    </Section>
  );
}
