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

/** Tiêu đề dòng của một thao tác chưa lưu xong. */
const pendingTitle = (write: PendingCage) =>
  write.kind === "add" ? `Lồng ${write.number}` : write.kind === "update" ? `Sửa lồng ${write.number}` : `Xóa lồng ${write.number}`;

/** Nhãn trạng thái của dòng chưa lưu: lỗi do không nhận được câu trả lời thì nói rõ là chưa chắc đã lưu. */
function pendingBadge(write: PendingCage) {
  if (write.status === "saving") return <Badge text="Đang lưu…" tone="neutral" />;
  return write.uncertain ? <Badge text="Chưa chắc đã lưu · Gửi lại để kiểm tra" tone="warning" /> : <Badge text="Lỗi · Gửi lại" tone="danger" />;
}

/**
 * Ô cân nhanh từng lồng của một bên (HTX hoặc thương lái): gõ kg rồi bấm "Xong" (Enter) trên bàn phím để lưu, bàn phím và ô nhập giữ nguyên để
 * gõ lồng kế tiếp, không đợi lồng trước lưu xong. Lồng gõ vào được `onAdd` đưa vào hàng đợi lưu; dưới ô nhập hiện các thao tác chưa lưu xong
 * ("Đang lưu…", "Lỗi · Gửi lại", "Chưa chắc đã lưu · Gửi lại để kiểm tra") và 3 lồng vừa cân (bấm để sửa). Lồng kế tiếp là lồng trống thấp nhất
 * trong 1 … `cageSlots`, tính cả lồng đã nhập mà chưa lưu xong; đủ lồng thì ẩn ô nhập.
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

  const adding = pending.filter((p) => p.kind === "add");
  const next = nextSlot(cageSlots, [...cages.map((c) => c.number), ...adding.map((p) => p.number)]);
  const recent = lastWeighed(cages);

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

  // Đủ lồng mà còn lồng chưa lưu xong: chưa phải "đã cân đủ".
  const title = cageSlots <= 0 ? "Cân lồng" : next !== null ? `Cân lồng ${next} / ${cageSlots}`
    : adding.length > 0 ? `Đã nhập đủ ${num(cageSlots, "lồng")}` : `Đã cân đủ ${num(cageSlots, "lồng")}`;

  return (
    <Section title={title}>
      {cageSlots <= 0 ? (
        <p className="form__intro">Lô chưa ghi số lồng nên chưa cân được.</p>
      ) : next === null ? (
        <p className="form__intro">
          {adding.length > 0
            ? `Đã nhập đủ ${num(cageSlots, "lồng")}, còn ${num(adding.length, "lồng")} chưa lưu xong. Lồng bị lỗi thì bấm vào dòng để gửi lại hoặc bỏ.`
            : `Đã cân đủ ${num(cageSlots, "lồng")} của lô, không cân thêm lồng được.${onPick ? " Muốn đổi số kg, bấm vào một lồng ở dưới." : ""}`}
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

      {(pending.length > 0 || recent.length > 0) && (
        <>
          <p className="form__hint">{pending.length > 0 ? "Chưa lưu xong" : "Vừa cân"}{onPick && recent.length > 0 ? ": bấm vào một lồng đã lưu để sửa." : "."}</p>
          <Rows>
            {pending.map((write) => (
              <Row key={write.operationId} title={pendingTitle(write)} value={num(write.kg, "kg")} badge={pendingBadge(write)}
                onClick={write.status === "failed" ? () => setFailed(write) : undefined} />
            ))}
            {recent.map((cage) => (
              <Row key={cage.id} title={`Lồng ${cage.number}`} value={num(cage.kg, "kg")} onClick={onPick ? () => onPick(cage) : undefined} />
            ))}
          </Rows>
        </>
      )}

      <Sheet visible={failed !== null} onClose={() => setFailed(null)} autoHeight mask handler
        title={failed ? `${pendingTitle(failed)} ${failed.uncertain ? "chưa chắc đã lưu" : "chưa lưu được"}` : ""}>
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
    </Section>
  );
}
