import type { CompareCage } from "@/features/sales/models/LotWeighing";

import { kgGap, pairByNumber } from "@/features/sales/utils/cageSlots";
import { highlightedFirst } from "@/features/sales/utils/weighingDisputes";
import { num } from "@/utils/format";

/** Bên đang xem được sửa lồng của mình: nhân viên sửa cột HTX, thương lái sửa cột của mình. */
export type CompareSide = "cooperative" | "trader";

/**
 * Bảng đối chiếu số cân: HTX và thương lái cùng cân từng lồng, lồng số N của HTX đặt cạnh lồng số N của thương lái (ghép theo số lồng, không theo
 * thứ tự cân), cho các lồng 1 … `cageSlots`. Chỉ dòng của lồng một bên chưa cân hoặc hai bên lệch mới có nhãn chữ "lệch … kg" và nền vàng, không chỉ dựa
 * vào màu; lồng cả hai bên chưa cân thì để trống. Hàng tổng nằm trên cùng. Số của HTX là số chính thức. `onPick` mở sửa một lồng của bên `editable`.
 * Đơn vị "kg" nằm ở tiêu đề cột để ô chỉ còn con số, vừa cột ở máy 320px và cỡ chữ rất lớn; hai số tổng có thể dài ("1.234,567 kg")
 * nên mỗi số một dòng trọn chiều ngang.
 * `highlights` (số lồng → dòng chữ): lồng vừa bị thương lái báo sai, hoặc vừa được HTX trả lời (chốt 02/12/2026), nằm trên cùng, nền xanh có vạch đậm
 * bên trái và dòng chữ giải thích, không chỉ dựa vào màu.
 */
export function WeighingCompare({ cages, traderCages, cageSlots, cagesKg, traderCagesKg, editable, onPick, highlights }: {
  cages: CompareCage[];
  traderCages: CompareCage[];
  cageSlots: number;
  cagesKg: number;
  traderCagesKg: number;
  editable?: CompareSide;
  onPick?: (cageId: string, number: number) => void;
  highlights?: Map<number, string>;
}) {
  const marks = highlights ?? new Map<number, string>();
  const pairs = highlightedFirst(pairByNumber(cages, traderCages, cageSlots), marks);
  const totalGap = kgGap(cagesKg, traderCagesKg);

  if (pairs.length === 0) return <p className="form__hint">Lô chưa có lồng nào để cân.</p>;

  return (
    <div className="weighing-compare">
      <div className="weighing-compare__row weighing-compare__row--total weighing-compare__row--first">
        <span className="weighing-compare__total">Tổng HTX: <span className="nowrap">{num(cagesKg, "kg")}</span></span>
        <span className="weighing-compare__total">Tổng thương lái: <span className="nowrap">{num(traderCagesKg, "kg")}</span></span>
        <span className={`weighing-compare__note${totalGap ? "" : " weighing-compare__note--ok"}`}>
          {totalGap
            ? `Tổng hai bên ${totalGap} (${num(cages.length, "lồng")} HTX, ${num(traderCages.length, "lồng")} thương lái).`
            : cages.length === traderCages.length ? "Hai bên khớp nhau." : `Tổng khớp nhưng số lồng khác nhau (${num(cages.length, "lồng")} HTX, ${num(traderCages.length, "lồng")} thương lái).`}
        </span>
      </div>
      <div className="weighing-compare__row weighing-compare__row--head">
        <span>Lồng</span>
        <span>HTX (kg)</span>
        <span>Thương lái (kg)</span>
      </div>
      {pairs.map(({ number, cooperative, trader, note }) => {
        const own = editable === "cooperative" ? cooperative : editable === "trader" ? trader : null;
        const mark = marks.get(number);
        const cells = (
          <>
            <span className="weighing-compare__cage">{number}</span>
            <span className="weighing-compare__kg">{cooperative ? num(cooperative.kg) : "—"}</span>
            <span className="weighing-compare__kg">{trader ? num(trader.kg) : "—"}</span>
            {mark && <span className="weighing-compare__flag">Lồng {number}: {mark}</span>}
            {note && <span className="weighing-compare__note">Lồng {number}: {note}</span>}
          </>
        );
        const className = `weighing-compare__row${mark ? " weighing-compare__row--flag" : note ? " weighing-compare__row--gap" : ""}`;
        return own && onPick ? (
          <button key={number} type="button" className={className} onClick={() => onPick(own.id, number)}
            aria-label={`Sửa lồng ${number}: HTX ${cooperative ? num(cooperative.kg, "kg") : "chưa cân"}, thương lái ${trader ? num(trader.kg, "kg") : "chưa cân"}${mark ? `, ${mark}` : ""}${note ? `, ${note}` : ""}`}>
            {cells}
          </button>
        ) : (
          <div key={number} className={className}>{cells}</div>
        );
      })}
    </div>
  );
}
