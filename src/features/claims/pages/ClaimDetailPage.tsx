import type { TraderQualityClaimView } from "@/features/claims/models/QualityClaim";
import { useState } from "react";
import { Button, Input, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Actions } from "@/components/Actions/Actions";
import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { useLoad } from "@/hooks/useLoad";
import { errorText } from "@/utils/errorText";
import { date, dateTime, money } from "@/utils/format";
import { ClaimAnswer } from "@/features/claims/components/ClaimAnswer/ClaimAnswer";
import { ClaimLines } from "@/features/claims/components/ClaimLines/ClaimLines";
import { ClaimPhotos } from "@/features/claims/components/ClaimPhotos/ClaimPhotos";
import { ClaimsGate } from "@/features/claims/components/ClaimsGate/ClaimsGate";
import { acceptOffer, CLAIM_LIMITS, declineOffer, myClaim } from "@/features/claims/services/claimService";
import { CLAIM_STATUS, claimStatus, offerText } from "@/features/claims/utils/claimText";
import "@/features/claims/styles/claims.scss";

/**
 * Một khiếu nại của thương lái: trạng thái, phản hồi của HTX, nội dung và ảnh đã gửi. Màn mà thông báo MSG-CLAIM-02 mở ra.
 * HTX đề xuất trả hàng hoặc giảm giá thì thương lái đồng ý hoặc không đồng ý tại đây, một lần, kèm lời nhắn nếu muốn.
 */
export default function ClaimDetailPage() {
  return (
    <ClaimsGate mode="trader">
      <MyClaimDetail />
    </ClaimsGate>
  );
}

function MyClaimDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const claim = useLoad(() => myClaim(id), [id]);
  const loaded = claim.data;

  return (
    <ManagePage
      title={loaded ? `Khiếu nại ${loaded.code}` : "Khiếu nại"}
      footer={
        loaded ? (
          <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/account/invoices?open=${encodeURIComponent(loaded.invoice.id)}`)}>
            Xem hóa đơn {loaded.invoice.code}
          </Button>
        ) : undefined
      }
    >
      <Loadable data={loaded} error={claim.error} reload={() => void claim.reload()}>
        {(c) => {
          const status = claimStatus(c, true);
          return (
            <>
              <Facts
                items={[
                  ["Trạng thái", <Badge key="status" text={status.text} tone={status.tone} />],
                  ["Hóa đơn", c.invoice.code],
                  ["Ngày hóa đơn", date(c.invoiceDate)],
                  ["Tổng tiền hóa đơn", money(c.invoiceTotal)],
                  ["Ngày gửi", dateTime(c.sentAt)],
                ]}
              />
              <ClaimAnswer claim={c} forTrader />
              {c.statusId === CLAIM_STATUS.offerMade && c.offer && (
                <OfferAnswer claim={c} onAnswered={(saved) => claim.setData(saved)} onStale={() => void claim.reload()} />
              )}
              <Section title="Nội dung đã gửi">
                <div className="card claim-card">
                  <p className="claim-text">{c.description}</p>
                  <ClaimPhotos photos={c.photos} />
                </div>
              </Section>
              <Section title="Hàng trong hóa đơn">
                <ClaimLines lines={c.lines} />
              </Section>
            </>
          );
        }}
      </Loadable>
    </ManagePage>
  );
}

/**
 * Trả lời đề xuất của HTX: "Đồng ý" hoặc "Không đồng ý", hỏi lại trước khi gửi vì chỉ trả lời được một lần. Đồng ý chưa đổi hóa đơn hay
 * công nợ, HTX lập phiếu trả hàng hoặc giảm giá sau. Câu trả lời đã có (trả lời ở máy khác) thì server báo MSG-GEN-09 và màn tải lại.
 */
function OfferAnswer({ claim, onAnswered, onStale }: {
  claim: TraderQualityClaimView; onAnswered: (saved: TraderQualityClaimView) => void; onStale: () => void;
}) {
  const { openSnackbar } = useSnackbar();
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState<"accept" | "decline" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const offer = offerText(claim.offer!, claim.offerAmount);

  const send = async () => {
    if (!asking || busy) return;
    setBusy(true);
    setError("");
    try {
      const body = { note: note.trim() || null };
      const saved = asking === "accept" ? await acceptOffer(claim.id, body) : await declineOffer(claim.id, body);
      openSnackbar({ text: asking === "accept" ? "Đã gửi: bạn đồng ý đề xuất của HTX." : "Đã gửi: bạn không đồng ý đề xuất của HTX.", type: "success", duration: 4000 });
      setAsking(null);
      onAnswered(saved.claim);
    } catch (err) {
      setError(errorText(err));
      setAsking(null);
      onStale();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Trả lời đề xuất">
      <div className="card form">
        <p className="form__intro">
          HTX đề xuất: <strong>{offer}</strong>. Bạn đồng ý hay không? Chỉ trả lời được một lần.
        </p>
        <Input.TextArea
          label="Lời nhắn cho HTX (không bắt buộc)"
          placeholder="Ví dụ: tôi mang hàng về kho sáng mai"
          value={note}
          maxLength={CLAIM_LIMITS.note}
          showCount
          disabled={busy}
          onChange={(e) => setNote(e.target.value)}
        />
        <FormError text={error} />
        <Actions>
          <Button fullWidth size="large" disabled={busy} onClick={() => setAsking("accept")}>
            Đồng ý đề xuất
          </Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setAsking("decline")}>
            Không đồng ý
          </Button>
        </Actions>
      </div>
      <ConfirmSheet
        visible={asking !== null}
        title={asking === "accept" ? "Đồng ý đề xuất?" : "Không đồng ý đề xuất?"}
        message={
          asking === "accept"
            ? `Bạn đồng ý: ${offer}. HTX sẽ lập phiếu trả hàng hoặc giảm giá cho hóa đơn ${claim.invoice.code}. Gửi rồi không đổi được.`
            : `Bạn không đồng ý: ${offer}. Hóa đơn và công nợ giữ nguyên; sau đó bạn có thể gửi khiếu nại mới. Gửi rồi không đổi được.`
        }
        confirmText={asking === "accept" ? "Đồng ý" : "Không đồng ý"}
        danger={asking === "decline"}
        busy={busy}
        onClose={() => setAsking(null)}
        onConfirm={() => void send()}
      />
    </Section>
  );
}
