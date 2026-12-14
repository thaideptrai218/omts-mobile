import type { SalesReturnOutcome, SalesReturnPreview } from "@/features/sales/models/SalesReturn";

import { Chips } from "@/components/Chips/Chips";
import { Section } from "@/components/Section/Section";
import { salesReturnLines } from "@/features/sales/utils/salesReturn";
import { money, num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

const OUTCOMES: [SalesReturnOutcome, string][] = [["BackForSale", "Bán lại"], ["ThrownAway", "Bỏ đi"]];

export function SalesReturnLines({ preview, outcomes, onChoose, disabled }: {
  preview: SalesReturnPreview;
  outcomes: Record<string, SalesReturnOutcome>;
  onChoose: (id: string, outcome: SalesReturnOutcome) => void;
  disabled?: boolean;
}) {
  const lines = salesReturnLines(preview, outcomes);
  const backForSale = preview.lines.reduce((sum, line, index) => sum + (lines[index].outcome === "BackForSale" ? line.kg : 0), 0);
  const thrownAway = preview.lines.reduce((sum, line) => sum + line.kg, 0) - backForSale;

  return (
    <Section title="Xem hàng: bán lại hay bỏ đi">
      <p className="form__hint">Hàu còn tốt thì chọn Bán lại, lô mở lại để bán cho thương lái khác. Hàu hỏng thì chọn Bỏ đi.</p>
      <div className="form">
        {preview.lines.map((line, index) => (
          <div key={line.invoiceLineId} className="card form">
            <p className="weighing-lot__title">{line.productName} · lô {line.lotCode}</p>
            <p className="form__hint">{num(line.kg, "kg")} · {money(line.amount)}</p>
            <fieldset disabled={disabled}>
              <Chips options={OUTCOMES} value={lines[index].outcome} onChange={(outcome) => onChoose(line.invoiceLineId, outcome)} />
            </fieldset>
          </div>
        ))}
      </div>
      <p className="form__hint" role="status">Bán lại {num(backForSale, "kg")}, bỏ đi {num(thrownAway, "kg")}.</p>
    </Section>
  );
}
