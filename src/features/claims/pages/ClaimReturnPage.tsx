import type { QualityClaimView } from "@/features/claims/models/QualityClaim";
import type { SalesReturnOutcome, SalesReturnPreview, ThrownAwayLotAnswer, ThrownAwayLotQuestion } from "@/features/sales/models/SalesReturn";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { Button, Input, Sheet, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Chips } from "@/components/Chips/Chips";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { money, num } from "@/utils/format";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { ClaimsGate } from "@/features/claims/components/ClaimsGate/ClaimsGate";
import { getClaim } from "@/features/claims/services/claimService";
import { CLAIM_STATUS } from "@/features/claims/utils/claimText";
import { createSalesReturn, salesReturnPreview, thrownAwayLotQuestion } from "@/features/sales/services/claimSettlementService";
import "@/features/claims/styles/claims.scss";

const OUTCOMES: [SalesReturnOutcome, string][] = [
  ["BackForSale", "Bán lại"],
  ["ThrownAway", "Bỏ đi"],
];

/**
 * Chủ HTX nhận hàu trả về của khiếu nại đã thống nhất trả hàng (BF-05.1, CLAIM-03): xem bằng mắt hoặc theo kinh nghiệm rồi chọn từng dòng bán lại cho thương lái
 * khác hay bỏ đi, ghi lý do và lập phiếu trả hàng. Phiếu trừ giá trị hóa đơn vào công nợ; phần công nợ không trừ hết là tiền HTX nợ lại thương lái, Kế toán
 * trả lại hoặc để trừ vào đơn sau (không trả tiền ngay ở đây). Lô bị bỏ hàu mà còn đang bán thì server hỏi lô còn bán tiếp không (MSG-HARVEST-02).
 */
export default function ClaimReturnPage() {
  return (
    <ClaimsGate mode="staff">
      <ReturnForm />
    </ClaimsGate>
  );
}

function ReturnForm() {
  const { id = "" } = useParams();
  const owner = useAtomValue(permissionsAtom)?.isCooperativeOwner ?? false;
  const data = useLoad(async () => {
    const claim = await getClaim(id);
    return { claim, preview: await salesReturnPreview(claim.invoice.id) };
  }, [id]);

  return (
    <ManagePage title="Nhận hàng trả về">
      <Loadable data={data.data} error={data.error} reload={() => void data.reload()}>
        {({ claim, preview }) =>
          !owner ? (
            <p className="card form__intro">Chủ HTX là người nhận hàng trả về và lập phiếu trả hàng của khiếu nại.</p>
          ) : claim.statusId !== CLAIM_STATUS.accepted || claim.offer !== "ReturnAllGoods" ? (
            <p className="card form__intro">Khiếu nại {claim.code} không chờ trả hàng (có thể đã lập phiếu hoặc chưa thống nhất). Quay lại khiếu nại để xem.</p>
          ) : (
            <ReturnEditor claim={claim} preview={preview} />
          )
        }
      </Loadable>
    </ManagePage>
  );
}

function ReturnEditor({ claim, preview }: { claim: QualityClaimView; preview: SalesReturnPreview }) {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const [outcomes, setOutcomes] = useState<Record<string, SalesReturnOutcome>>({});
  const [reason, setReason] = useState(`Trả hàng theo khiếu nại ${claim.code}`);
  const [answers, setAnswers] = useState<ThrownAwayLotAnswer[]>([]);
  const [question, setQuestion] = useState<ThrownAwayLotQuestion | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Mặc định của server (bỏ đi) cho mọi dòng; Chủ HTX đổi từng dòng sau khi xem hàng.
  useEffect(() => {
    setOutcomes(Object.fromEntries(preview.lines.map((l) => [l.invoiceLineId, preview.defaultOutcome])));
  }, [preview]);

  const save = async (given: ThrownAwayLotAnswer[]) => {
    if (!reason.trim()) {
      setError("Ghi lý do trả hàng.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await createSalesReturn(preview.invoiceId, {
        reason: reason.trim(),
        rowVersion: preview.rowVersion,
        lines: preview.lines.map((l) => ({ invoiceLineId: l.invoiceLineId, outcome: outcomes[l.invoiceLineId] ?? preview.defaultOutcome })),
        qualityClaimId: claim.id,
        thrownAwayLots: given,
      });
      const owed = saved.owedBack > 0 ? ` HTX còn nợ ${claim.customer.name} ${money(saved.owedBack)}, Kế toán đã được báo để trả lại hoặc trừ vào đơn sau.` : "";
      openSnackbar({ text: `Đã lập phiếu trả hàng ${saved.return.code}.${owed}`, type: "success", duration: 6000 });
      navigate(`/manage/quality-claims/${claim.id}`, { replace: true });
    } catch (err) {
      const asked = thrownAwayLotQuestion(err);
      if (asked) {
        setAnswers(given);
        setQuestion(asked);
      } else {
        setError(errorText(err));
      }
    } finally {
      setBusy(false);
    }
  };

  // Trả lời câu hỏi về một lô rồi gửi lại; server hỏi tiếp lô sau nếu còn.
  const answer = (a: ThrownAwayLotAnswer) => {
    setQuestion(null);
    void save([...answers, a]);
  };

  const backForSale = preview.lines.filter((l) => outcomes[l.invoiceLineId] === "BackForSale").reduce((s, l) => s + l.kg, 0);
  const thrownAway = preview.lines.reduce((s, l) => s + l.kg, 0) - backForSale;

  return (
    <>
      <Facts
        items={[
          ["Khiếu nại", claim.code],
          ["Thương lái", claim.customer.name],
          ["Hóa đơn", preview.invoiceCode],
          ["Giá trị trả hàng", money(preview.value)],
          ["Trừ vào công nợ", preview.debtPart !== null ? money(preview.debtPart) : null],
          ["HTX nợ lại thương lái", preview.refundPart ? money(preview.refundPart) : null],
        ]}
      />
      {preview.refundPart ? (
        <p className="form__hint">
          Công nợ không trừ hết giá trị trả hàng. Phần {money(preview.refundPart)} là tiền HTX nợ lại thương lái; Kế toán sẽ trả lại bằng tiền mặt hoặc chuyển khoản,
          hoặc để trừ vào đơn sau.
        </p>
      ) : null}

      <Section title="Xem hàng: bán lại hay bỏ đi">
        <p className="form__hint">Hàu còn tốt thì chọn Bán lại, lô mở lại để bán cho thương lái khác. Hàu hỏng thì chọn Bỏ đi.</p>
        <div className="form">
          {preview.lines.map((l) => (
            <div key={l.invoiceLineId} className="card form">
              <p className="claim-line__title">{l.productName} · lô {l.lotCode}</p>
              <p className="claim-card__meta">{num(l.kg, "kg")} · {money(l.amount)}</p>
              <Chips options={OUTCOMES} value={outcomes[l.invoiceLineId] ?? preview.defaultOutcome}
                onChange={(v) => setOutcomes((o) => ({ ...o, [l.invoiceLineId]: v }))} />
            </div>
          ))}
        </div>
        <p className="form__hint" role="status">Bán lại {num(backForSale, "kg")}, bỏ đi {num(thrownAway, "kg")}.</p>
      </Section>

      <Section title="Lý do trả hàng">
        <div className="card form">
          <Input.TextArea label="Lý do (bắt buộc)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} showCount disabled={busy} />
          <FormError text={error} />
          <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save(answers)}>
            Lập phiếu trả hàng
          </Button>
        </div>
      </Section>

      <LotQuestionSheet question={question} busy={busy} onClose={() => setQuestion(null)} onAnswer={answer} />
    </>
  );
}

/**
 * MSG-HARVEST-02: hàu trả về của lô sẽ bỏ đi mà lô còn đang bán. Còn bán tiếp, hoặc đóng lô ngay; đóng lô mà còn hàu chưa bán thì chọn lý do
 * (không bán được hay hư hỏng), phần còn lại tính là hao.
 */
function LotQuestionSheet({ question, busy, onClose, onAnswer }: {
  question: ThrownAwayLotQuestion | null; busy: boolean; onClose: () => void; onAnswer: (a: ThrownAwayLotAnswer) => void;
}) {
  const q = question;
  const close = (reason: "Unsold" | "Spoiled" | null) =>
    q && onAnswer({ harvestLotId: q.harvestLotId, stillForSale: false, leftoverKg: q.remainingKg > 0 ? q.remainingKg : null, closeReason: reason });
  return (
    <Sheet visible={q !== null} onClose={onClose} autoHeight mask handler swipeToClose={!busy} maskClosable={!busy} title={q ? `Lô ${q.lotCode} còn bán tiếp không?` : ""}>
      {q && (
        <div className="sheet-form form">
          <p className="form__intro">
            {num(q.discardedKg, "kg")} hàu trả về của lô {q.lotCode} sẽ bỏ đi. Lô này còn {num(q.remainingKg, "kg")} đang bán. Còn bán tiếp, hay đóng lô ngay?
          </p>
          <div className="sheet-actions">
            <Button fullWidth size="large" disabled={busy} onClick={() => onAnswer({ harvestLotId: q.harvestLotId, stillForSale: true, leftoverKg: null, closeReason: null })}>
              Còn bán tiếp
            </Button>
            {q.remainingKg > 0 ? (
              <>
                <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => close("Unsold")}>Đóng lô: phần còn lại không bán được</Button>
                <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => close("Spoiled")}>Đóng lô: phần còn lại bị hư</Button>
              </>
            ) : (
              <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => close(null)}>Đóng lô</Button>
            )}
            <Button fullWidth size="large" variant="tertiary" disabled={busy} onClick={onClose}>Quay lại</Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
