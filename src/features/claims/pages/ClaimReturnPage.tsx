import type { QualityClaimView } from "@/features/claims/models/QualityClaim";
import type { SalesReturnOutcome, SalesReturnPreview, ThrownAwayLotAnswer, ThrownAwayLotQuestion } from "@/features/sales/models/SalesReturn";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { Button, Input, useNavigate, useParams, useSnackbar } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { money } from "@/utils/format";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { ClaimsGate } from "@/features/claims/components/ClaimsGate/ClaimsGate";
import { getClaim } from "@/features/claims/services/claimService";
import { CLAIM_STATUS } from "@/features/claims/utils/claimText";
import { LotQuestionSheet } from "@/features/sales/components/LotQuestionSheet/LotQuestionSheet";
import { SalesReturnLines } from "@/features/sales/components/SalesReturnLines/SalesReturnLines";
import { SalesReturnMoney } from "@/features/sales/components/SalesReturnMoney/SalesReturnMoney";
import { createSalesReturn, salesReturnPreview } from "@/features/sales/services/salesReturnService";
import { salesReturnLines, thrownAwayLotQuestion } from "@/features/sales/utils/salesReturn";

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
        lines: salesReturnLines(preview, outcomes),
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

  return (
    <>
      <SalesReturnMoney preview={preview} context={[["Khiếu nại", claim.code], ["Thương lái", claim.customer.name]]} deferred />
      <SalesReturnLines preview={preview} outcomes={outcomes} onChoose={(id, outcome) => setOutcomes((current) => ({ ...current, [id]: outcome }))} />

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
