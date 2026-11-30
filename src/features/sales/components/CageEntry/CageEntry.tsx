import type { PendingCage } from "@/features/sales/models/LotWeighing";
import { useRef, useState } from "react";
import { Button, Sheet } from "zmp-ui";
import type { InputRef } from "zmp-ui/input";

import { Badge } from "@/components/Badge/Badge";
import FormError from "@/components/FormError/FormError";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { cageKg } from "@/features/sales/services/lotWeighingService";
import { lastWeighed, nextSlot } from "@/features/sales/utils/cageSlots";
import { num } from "@/utils/format";

const KG_HINT = "Nhập số kg lớn hơn 0, tối đa 3 số sau dấu phẩy (ví dụ 48,5).";

/** Một lồng đã cân để hiện ở "Vừa cân": bấm để sửa. */
type WeighedCage = { id: string; number: number; kg: number; weighedAt: string };

/**
 * Ô cân nhanh từng lồng của một bên (HTX hoặc thương lái): gõ kg rồi bấm "Xong" (Enter) trên bàn phím để lưu, bàn phím và ô nhập giữ nguyên để
 * gõ lồng kế tiếp, không đợi lồng trước lưu xong. Lồng gõ vào được `onAdd` đưa vào hàng đợi lưu; dưới ô nhập hiện các lồng chưa lưu xong
 * ("Đang lưu…", "Lỗi · Gửi lại") và 3 lồng vừa cân (bấm để sửa). Lồng kế tiếp là lồng trống thấp nhất trong 1 … `cageSlots`; đủ lồng thì ẩn ô nhập.
 * Bàn phím số của iOS không có phím "Xong", nên vẫn có nút "Lưu lồng" ngay dưới ô; nút này không cướp tiêu điểm của ô nhập.
 */
export function CageEntry({ cageSlots, cages, pending, labelFor, onAdd, onRetry, onDiscard, onPick }: {
  cageSlots: number;
  cages: WeighedCage[];
  pending: readonly PendingCage[];
  /** Nhãn ô nhập cho lồng số `number`. */
  labelFor: (number: number) => string;
  onAdd: (number: number, kg: number) => void;
  onRetry: (operationId: string) => void;
  onDiscard: (operationId: string) => void;
  /** Có thì bấm một lồng vừa cân sẽ mở sửa; không có (lô đã đóng) thì chỉ xem. */
  onPick?: (cage: WeighedCage) => void;
}) {
  const [kg, setKg] = useState("");
  const [error, setError] = useState("");
  const [failed, setFailed] = useState<PendingCage | null>(null);
  const input = useRef<InputRef>(null);

  const next = nextSlot(cageSlots, [...cages.map((c) => c.number), ...pending.map((p) => p.number)]);
  const recent = lastWeighed(cages);
  const unsaved = [...pending].sort((a, b) => b.number - a.number);

  const submit = () => {
    if (next === null) return;
    const value = cageKg(kg);
    if (value === null) {
      setError(KG_HINT);
      return;
    }
    setError("");
    onAdd(next, value);
    setKg("");
    // Một số bàn phím đóng lại sau "Xong": đặt lại tiêu điểm để người cân gõ tiếp lồng sau ngay.
    input.current?.focus();
  };

  const title = cageSlots <= 0 ? "Cân lồng" : next === null ? `Đã cân đủ ${num(cageSlots, "lồng")}` : `Cân lồng ${next} / ${cageSlots}`;

  return (
    <Section title={title}>
      {cageSlots <= 0 ? (
        <p className="form__intro">Lô chưa ghi số lồng nên chưa cân được.</p>
      ) : next === null ? (
        <p className="form__intro">
          Đã cân đủ {num(cageSlots, "lồng")} của lô, không cân thêm lồng được.{onPick ? " Muốn đổi số kg, bấm vào một lồng ở dưới." : ""}
        </p>
      ) : (
        <div className="form">
          <NumberInput label={labelFor(next)} value={kg} onChange={(v) => { setKg(v); setError(""); }} decimal inputRef={input} onEnter={submit} />
          <FormError text={error} />
          {/* Giữ tiêu điểm ở ô nhập khi bấm nút để bàn phím không đóng lại. */}
          <Button fullWidth size="large" disabled={!kg.trim()} onMouseDown={(e) => e.preventDefault()} onClick={submit}>
            Lưu lồng {next}
          </Button>
        </div>
      )}

      {(unsaved.length > 0 || recent.length > 0) && (
        <>
          <p className="form__hint">{unsaved.length > 0 ? "Lồng vừa nhập" : "Vừa cân"}{onPick && recent.length > 0 ? ": bấm vào một lồng đã lưu để sửa." : "."}</p>
          <Rows>
            {unsaved.map((cage) => (
              <Row key={cage.operationId} title={`Lồng ${cage.number}`} value={num(cage.kg, "kg")}
                badge={cage.status === "saving" ? <Badge text="Đang lưu…" tone="neutral" /> : <Badge text="Lỗi · Gửi lại" tone="danger" />}
                onClick={cage.status === "failed" ? () => setFailed(cage) : undefined} />
            ))}
            {recent.map((cage) => (
              <Row key={cage.id} title={`Lồng ${cage.number}`} value={num(cage.kg, "kg")} onClick={onPick ? () => onPick(cage) : undefined} />
            ))}
          </Rows>
        </>
      )}

      <Sheet visible={failed !== null} onClose={() => setFailed(null)} autoHeight mask handler title={failed ? `Lồng ${failed.number} chưa lưu được` : ""}>
        <div className="sheet-form form">
          <div className="form__intro">{failed ? `${num(failed.kg, "kg")}. ${failed.error}` : ""}</div>
          <Button fullWidth size="large" onClick={() => { if (failed) onRetry(failed.operationId); setFailed(null); }}>Gửi lại</Button>
          <Button fullWidth size="large" variant="secondary" onClick={() => { if (failed) onDiscard(failed.operationId); setFailed(null); }}>Bỏ lồng này</Button>
        </div>
      </Sheet>
    </Section>
  );
}
