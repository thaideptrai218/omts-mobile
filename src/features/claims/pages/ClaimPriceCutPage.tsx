import type { QualityClaimView } from "@/features/claims/models/QualityClaim";
import type { SalesPriceAdjustmentPreview } from "@/features/sales/models/SalesPriceAdjustment";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, Input, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Facts } from "@/components/Facts/Facts";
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
import { createPriceAdjustment, priceAdjustmentPreview } from "@/features/sales/services/claimSettlementService";
import "@/features/claims/styles/claims.scss";

/**
 * Chủ HTX ghi mức giảm đã thống nhất vào hóa đơn (BF-05.1: duyệt giá xong là lưu giảm giá vào hóa đơn và gửi lại hóa đơn). Phiếu giảm giá trừ vào tổng hóa đơn
 * và công nợ; phần công nợ không trừ hết là tiền HTX nợ lại thương lái, Kế toán trả lại hoặc để trừ vào đơn sau (không trả tiền ngay ở đây).
 */
export default function ClaimPriceCutPage() {
  return (
    <ClaimsGate mode="staff">
      <PriceCutForm />
    </ClaimsGate>
  );
}

function PriceCutForm() {
  const { id = "" } = useParams();
  const owner = useAtomValue(permissionsAtom)?.isCooperativeOwner ?? false;
  const data = useLoad(async () => {
    const claim = await getClaim(id);
    // Chỉ khiếu nại đã thống nhất giảm giá mới có bản xem trước; khác thì màn báo và không gọi.
    const ready = claim.statusId === CLAIM_STATUS.accepted && claim.offer === "PriceCutWholeInvoice";
    return { claim, preview: ready ? await priceAdjustmentPreview(claim.id) : null };
  }, [id]);

  return (
    <ManagePage title="Ghi giảm giá vào hóa đơn">
      <Loadable data={data.data} error={data.error} reload={() => void data.reload()}>
        {({ claim, preview }) =>
          !owner ? (
            <p className="card form__intro">Chủ HTX là người ghi giảm giá theo khiếu nại.</p>
          ) : !preview ? (
            <p className="card form__intro">Khiếu nại {claim.code} chưa thống nhất mức giảm, hoặc đã ghi giảm giá rồi. Quay lại khiếu nại để xem.</p>
          ) : (
            <PriceCutEditor claim={claim} preview={preview} />
          )
        }
      </Loadable>
    </ManagePage>
  );
}

function PriceCutEditor({ claim, preview }: { claim: QualityClaimView; preview: SalesPriceAdjustmentPreview }) {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const [reason, setReason] = useState(`Giảm giá theo khiếu nại ${claim.code}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    if (!reason.trim()) {
      setError("Ghi lý do giảm giá.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await createPriceAdjustment({ claimId: claim.id, reason: reason.trim(), rowVersion: preview.claimRowVersion });
      const owed = saved.owedBack > 0 ? ` HTX còn nợ ${claim.customer.name} ${money(saved.owedBack)}, Kế toán đã được báo.` : "";
      openSnackbar({ text: `Đã ghi giảm giá ${saved.adjustment.code}, hóa đơn còn ${money(saved.adjustment.invoiceTotal)}.${owed}`, type: "success", duration: 6000 });
      navigate(`/manage/quality-claims/${claim.id}`, { replace: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Facts
        items={[
          ["Khiếu nại", claim.code],
          ["Thương lái", claim.customer.name],
          ["Hóa đơn", preview.invoiceCode],
          ["Tổng hóa đơn hiện tại", money(preview.invoiceTotal)],
          ["Giảm", money(preview.amount)],
          ["Tổng sau khi giảm", money(preview.invoiceTotal - preview.amount)],
          ["Trừ vào công nợ", money(preview.debtPart)],
          ["HTX nợ lại thương lái", preview.refundPart > 0 ? money(preview.refundPart) : null],
        ]}
      />
      {preview.refundPart > 0 && (
        <p className="form__hint">
          Công nợ không trừ hết mức giảm. Phần {money(preview.refundPart)} là tiền HTX nợ lại thương lái; Kế toán sẽ trả lại hoặc để trừ vào đơn sau.
        </p>
      )}
      <Section title="Lý do giảm giá">
        <div className="card form">
          <Input.TextArea label="Lý do (bắt buộc)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} showCount disabled={busy} />
          <FormError text={error} />
          <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>
            Ghi giảm {money(preview.amount)} vào hóa đơn
          </Button>
        </div>
      </Section>
    </>
  );
}
