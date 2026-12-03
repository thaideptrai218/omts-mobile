import type { CageGridState } from "@/features/sales/hooks/useCageGrid";
import type { CageGridRow, PendingCage, WeighingSheetView } from "@/features/sales/models/LotWeighing";
import { useState } from "react";
import { Button, Sheet } from "zmp-ui";

import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { kgGap } from "@/features/sales/utils/cageSlots";
import { needsClosing } from "@/features/sales/utils/weighingClosing";
import { num } from "@/utils/format";

/** Lồng đã cân mà số đang bị ẩn. */
const WEIGHED = "Đã cân";

/** Số kg của một ô: số, "Đã cân" khi số bị ẩn, hoặc gạch khi chưa cân. */
const kgOrWeighed = (kg: number | null, weighed: boolean) => (kg !== null ? num(kg) : weighed ? WEIGHED : "—");

/** "48,5 kg" của lồng sắp xóa, hoặc "này" khi số bị ẩn. */
const cageText = (kg: number | null) => (kg !== null ? num(kg, "kg") : "này");

/** Tên của một thao tác chưa lưu xong. */
const writeTitle = (write: PendingCage) =>
  write.kind === "add" ? `Lồng ${write.number}` : write.kind === "update" ? `Sửa lồng ${write.number}` : `Xóa lồng ${write.number}`;

/** Chữ của dòng có thao tác lỗi: không nhận được câu trả lời thì nói rõ là chưa chắc đã lưu. */
const failedText = (write: PendingCage) =>
  write.uncertain ? "Chưa chắc đã lưu · Bấm để gửi lại" : write.kind === "remove" ? "Chưa xóa được · Bấm để xem" : "Chưa lưu được · Bấm để xem";

/**
 * Lưới ô cân của phiếu cân, chung cho HTX và thương lái (chốt 02/12/2026): mở sẵn số ô của phiếu (xem `sheetSlots`), mỗi lồng một dòng có ô kg, cạnh số của bên kia. Gõ vào ô nào là cân lồng đó;
 * bấm "Tiếp" trên bàn phím thì lưu và nhảy sang ô trống kế tiếp, chạm ô khác cũng lưu (bàn phím số của iOS không có phím "Tiếp"). Xóa trắng ô đã lưu là xóa lồng. Dòng bị báo sai hay vừa được trả lời
 * nằm trên cùng, nền xanh có vạch đậm; dòng lệch nền vàng, lồng server báo chưa khớp nền đỏ (chốt 03/12/2026); luôn kèm chữ, không chỉ dựa vào màu. Cân nhiều lồng hơn số ô mở sẵn thì bấm "Thêm lồng"; lô đã cân đủ số lồng đã thu thì ô trống khóa lại.
 * Đơn vị "kg" nằm ở tiêu đề cột để ô chỉ còn con số, vừa cột ở máy 320px và cỡ chữ rất lớn.
 */
export function CageGrid({ grid, sheet, pending, canEdit, onRetry, onDiscard }: {
  grid: CageGridState;
  sheet: WeighingSheetView;
  pending: readonly PendingCage[];
  canEdit: boolean;
  onRetry: (operationId: string) => void;
  onDiscard: (operationId: string) => void;
}) {
  const [failed, setFailed] = useState<PendingCage | null>(null);
  const trader = grid.side === "trader";
  const paired = trader || sheet.traderName !== null;
  const failures = pending.filter((p) => p.status === "failed");
  const totalGap = kgGap(sheet.cagesKg, sheet.traderCagesKg);
  const closing = needsClosing(sheet);
  const matched = closing && !sheet.cooperativeKgHidden && sheet.mismatchedCages?.length === 0 && sheet.cages.length > 0;
  const withdrawn = closing && sheet.agreement ? ` Việc đồng ý số cân bị hủy, ${trader ? "bạn" : "thương lái"} phải đồng ý lại.` : "";
  const [mine, theirs] = trader ? ["Bạn", "HTX"] : ["HTX", "Thương lái"];

  return (
    <div className="cage-grid-block">
      {failures.length > 1 && (
        <div className="cage-grid__failures" role="status">
          <p className="form__hint">Có {num(failures.length, "lồng")} chưa lưu được.</p>
          <Button fullWidth size="large" variant="secondary" onClick={() => failures.forEach((f) => onRetry(f.operationId))}>Gửi lại tất cả</Button>
        </div>
      )}

      {grid.rows.length === 0 ? (
        <p className="form__hint">Phiếu chưa có lồng nào.</p>
      ) : (
        <div className={`cage-grid${paired ? "" : " cage-grid--single"}`}>
          {paired && (
            <div className="cage-grid__totals">
              <span className="cage-grid__total">Tổng HTX: <span className="nowrap">{sheet.cooperativeKgHidden ? "chưa hiện" : num(sheet.cagesKg, "kg")}</span></span>
              <span className="cage-grid__total">Tổng thương lái: <span className="nowrap">{num(sheet.traderCagesKg, "kg")}</span></span>
              {matched && <span className="cage-grid__note cage-grid__note--ok">Hai bên khớp từng lồng.</span>}
              {/* Khớp tổng chưa phải là khớp từng lồng: server đã báo lồng chưa khớp thì không so tổng để khỏi hiểu nhầm là xong. */}
              {!matched && sheet.traderCages.length > 0 && sheet.cagesKg !== null && !(closing && !totalGap) && (
                <span className={`cage-grid__note${totalGap ? "" : " cage-grid__note--ok"}`}>
                  {totalGap
                    ? `Tổng hai bên ${totalGap} (${num(sheet.cages.length, "lồng")} HTX, ${num(sheet.traderCages.length, "lồng")} thương lái).`
                    : sheet.cages.length === sheet.traderCages.length
                      ? "Hai bên khớp nhau."
                      : `Tổng khớp nhưng số lồng khác nhau (${num(sheet.cages.length, "lồng")} HTX, ${num(sheet.traderCages.length, "lồng")} thương lái).`}
                </span>
              )}
            </div>
          )}
          <div className="cage-grid__row cage-grid__row--head">
            <span>Lồng</span>
            <span>{mine} (kg)</span>
            {paired && <span>{theirs} (kg)</span>}
          </div>
          {grid.rows.map((row) => (
            <GridRow key={row.number} grid={grid} row={row} paired={paired} canEdit={canEdit} who={mine} onFailed={setFailed} />
          ))}
        </div>
      )}

      {canEdit && grid.canAdd && (
        <Button fullWidth size="large" variant="secondary" onClick={grid.addCage}>Thêm lồng</Button>
      )}

      <ConfirmSheet
        visible={grid.removing !== null}
        title={grid.removing ? `Xóa lồng ${grid.removing.number}?` : ""}
        message={grid.removing
          ? trader
            ? `Lồng ${cageText(grid.removing.kg)} sẽ không còn trong số bạn cân; ô của lồng ${grid.removing.number} trống lại để cân lại. Số của HTX không đổi.${withdrawn}`
            : `Lồng ${cageText(grid.removing.kg)} sẽ không còn trong phiếu cân; ô của lồng ${grid.removing.number} trống lại để cân lại. Sau khi xóa cần hoàn tất lại phiếu cân.${withdrawn}`
          : ""}
        confirmText="Xóa lồng"
        cancelText="Không, giữ số cũ"
        danger
        onClose={grid.cancelRemove}
        onConfirm={grid.confirmRemove}
      />

      <Sheet visible={failed !== null} onClose={() => setFailed(null)} autoHeight mask handler
        title={failed ? `${writeTitle(failed)} ${failed.uncertain ? "chưa chắc đã lưu" : failed.kind === "remove" ? "chưa xóa được" : "chưa lưu được"}` : ""}>
        <div className="sheet-form form">
          <div className="form__intro">
            {failed ? (failed.uncertain
              ? `${num(failed.kg, "kg")}. Chưa nhận được câu trả lời của máy chủ nên chưa biết đã lưu chưa. Gửi lại để kiểm tra: nếu đã lưu thì không bị cân trùng.`
              : `${num(failed.kg, "kg")}. ${failed.error}`) : ""}
          </div>
          <Button fullWidth size="large" onClick={() => { if (failed) onRetry(failed.operationId); setFailed(null); }}>Gửi lại</Button>
          {/* Lồng thêm chưa chắc đã lưu chỉ gửi lại được: bỏ đi thì có thể mất một lồng đã lưu khỏi hàng mà không ai biết. */}
          {!(failed?.kind === "add" && failed.uncertain) && (
            <Button fullWidth size="large" variant="secondary" onClick={() => { if (failed) onDiscard(failed.operationId); setFailed(null); }}>
              {failed?.uncertain ? "Bỏ, tôi sẽ xem lại phiếu cân" : "Bỏ thao tác này"}
            </Button>
          )}
        </div>
      </Sheet>
    </div>
  );
}

/** Một lồng trên lưới: số lồng, ô kg của bên đang cân, số của bên kia, rồi các dòng chữ (báo sai, lệch, lỗi, đang lưu). */
function GridRow({ grid, row, paired, canEdit, who, onFailed }: {
  grid: CageGridState;
  row: CageGridRow;
  paired: boolean;
  canEdit: boolean;
  who: string;
  onFailed: (write: PendingCage) => void;
}) {
  const { number, write } = row;
  const error = grid.drafts[number]?.error || grid.notices[number] || "";
  const tone = `${row.mark ? " cage-grid__row--flag" : ""}${row.mismatched ? " cage-grid__row--bad" : !row.mark && (row.note || error) ? " cage-grid__row--gap" : ""}`;
  return (
    <div className={`cage-grid__row${tone}`}>
      <span className="cage-grid__cage">{number}</span>
      {canEdit ? (
        <input
          ref={grid.bind(number)}
          className="cage-grid__input"
          type="text"
          inputMode="decimal"
          enterKeyHint="next"
          autoComplete="off"
          aria-label={`Số kg lồng ${number}, ${who} cân`}
          aria-invalid={error ? true : undefined}
          value={grid.valueOf(row)}
          placeholder={row.own && row.own.kg === null ? WEIGHED : undefined}
          readOnly={write !== null || grid.isLocked(row)}
          onChange={(e) => grid.type(row, e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={() => grid.commit(number)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            grid.enter(number);
          }}
        />
      ) : (
        <span className="cage-grid__kg">{kgOrWeighed(row.kg, row.own !== null)}</span>
      )}
      {paired && <span className="cage-grid__kg">{kgOrWeighed(row.other?.kg ?? null, row.other !== null)}</span>}
      {row.mark && <span className="cage-grid__flag">Lồng {number}: {row.mark}</span>}
      {row.note && <span className={`cage-grid__note${row.mismatched ? " cage-grid__note--bad" : ""}`}>Lồng {number}: {row.note}</span>}
      {error && <span className="cage-grid__note" role="alert">{error}</span>}
      {write?.status === "saving" && <span className="cage-grid__hint">{write.kind === "remove" ? "Đang xóa…" : "Đang lưu…"}</span>}
      {write?.status === "failed" && (
        <button type="button" className="cage-grid__retry" onClick={() => onFailed(write)}>{failedText(write)}</button>
      )}
    </div>
  );
}
