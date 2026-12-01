import type { ClaimMoveDraft, TraderQualityClaimView } from "@/features/claims/models/QualityClaim";
import { useState } from "react";
import { Button, useNavigate, useParams, useSnackbar } from "zmp-ui";

import { Actions } from "@/components/Actions/Actions";
import { Badge } from "@/components/Badge/Badge";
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
import { ClaimMoveSheet } from "@/features/claims/components/ClaimMoveSheet/ClaimMoveSheet";
import { ClaimPhotos } from "@/features/claims/components/ClaimPhotos/ClaimPhotos";
import { ClaimRounds } from "@/features/claims/components/ClaimRounds/ClaimRounds";
import { ClaimsGate } from "@/features/claims/components/ClaimsGate/ClaimsGate";
import { acceptOffer, chooseReturn, declineOffer, myClaim, proposePriceCut } from "@/features/claims/services/claimService";
import { CLAIM_STATUS, claimStatus, maxPriceCut, offerText } from "@/features/claims/utils/claimText";
import "@/features/claims/styles/claims.scss";

/**
 * Một khiếu nại của thương lái: trạng thái, phản hồi của HTX, các lần trao đổi, nội dung và ảnh đã gửi. Màn mà thông báo MSG-CLAIM-02 và MSG-CLAIM-08 mở ra.
 * HTX chấp nhận thì thương lái chọn ở đây (BF-05.1): trả lại hàng, hoặc đề nghị một mức giảm giá (tối đa 50% tổng hóa đơn); HTX đề nghị lại thì đồng ý,
 * đề nghị mức khác, hoặc không đồng ý, mà không đồng ý là trả lại hàng (chốt 01/12/2026).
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
              {c.statusId === CLAIM_STATUS.offerMade && (
                <TraderMoves claim={c} onAnswered={(saved) => claim.setData(saved)} onStale={() => void claim.reload()} />
              )}
              <ClaimRounds rounds={c.rounds} forTrader />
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

type Move = "accept" | "return" | "priceCut" | "decline";

const SENT: Record<Move, string> = {
  accept: "Đã gửi: bạn đồng ý gợi ý của HTX.",
  return: "Đã gửi: bạn chọn trả lại hàng.",
  priceCut: "Đã gửi đề nghị giảm giá cho HTX.",
  decline: "Đã gửi: bạn không đồng ý, sẽ trả lại hàng.",
};

/**
 * Lượt của thương lái (BF-05.1, chốt 01/12/2026). Vừa được chấp nhận (HTX chưa đề nghị gì) thì chọn trả lại toàn bộ hàng hoặc đề nghị một mức giảm.
 * HTX đề nghị lại một mức giảm thì đồng ý mức đó, đề nghị mức khác, hoặc không đồng ý, mà không đồng ý là trả lại hàng. HTX đề nghị trả hàng thì đồng ý trả hàng
 * hoặc đề nghị mức giảm. Mức giảm tối đa 50% tổng hóa đơn. Mỗi bước hỏi lại trước khi gửi vì không sửa được; lượt đã qua (trả lời ở máy khác) thì server
 * báo MSG-GEN-09 và màn tải lại.
 */
function TraderMoves({ claim, onAnswered, onStale }: {
  claim: TraderQualityClaimView; onAnswered: (saved: TraderQualityClaimView) => void; onStale: () => void;
}) {
  const { openSnackbar } = useSnackbar();
  const [move, setMove] = useState<Move | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const suggestion = claim.offer ? offerText(claim.offer, claim.offerAmount) : null;
  const suggestsCut = claim.offer === "PriceCutWholeInvoice" && claim.offerAmount !== null;
  const suggestsReturn = claim.offer === "ReturnAllGoods";
  const code = claim.invoice.code;

  const send = async (draft: ClaimMoveDraft): Promise<boolean> => {
    if (!move || busy) return false;
    setBusy(true);
    setError("");
    try {
      const body = { note: draft.note };
      const saved =
        move === "priceCut" ? await proposePriceCut(claim.id, { amount: draft.amount ?? 0, note: draft.note })
          : move === "accept" ? await acceptOffer(claim.id, body)
            : move === "return" ? await chooseReturn(claim.id, body)
              : await declineOffer(claim.id, body);
      openSnackbar({ text: SENT[move], type: "success", duration: 4000 });
      setMove(null);
      onAnswered(saved.claim);
      return true;
    } catch (err) {
      setError(errorText(err));
      setMove(null);
      onStale();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const sheet: Record<Move, { title: string; intro: string; confirm: string }> = {
    accept: {
      title: `Đồng ý: ${suggestion?.toLowerCase() ?? ""}?`,
      intro: suggestsReturn
        ? `Bạn mang toàn bộ hàng của hóa đơn ${code} về trả HTX; HTX xem hàng rồi lập phiếu trả hàng. Gửi rồi không đổi được.`
        : `HTX sẽ ghi ${suggestion?.toLowerCase() ?? "mức giảm"} vào hóa đơn ${code} và gửi lại hóa đơn cho bạn. Gửi rồi không đổi được.`,
      confirm: "Đồng ý",
    },
    return: {
      title: "Trả lại toàn bộ hàng?",
      intro: `Bạn mang toàn bộ hàng của hóa đơn ${code} về trả HTX. HTX xem hàng rồi lập phiếu trả hàng; công nợ đổi khi phiếu được lập. Gửi rồi không đổi được.`,
      confirm: "Chọn trả hàng",
    },
    priceCut: {
      title: suggestsCut ? "Đề nghị mức giảm khác" : "Đề nghị giảm giá",
      intro: `Gõ số tiền bạn muốn HTX giảm cho cả hóa đơn ${code}, tối đa ${money(maxPriceCut(claim.invoiceTotal))} (50% tổng hóa đơn). HTX sẽ đồng ý, hoặc đề nghị một mức khác để bạn chọn tiếp.`,
      confirm: "Gửi đề nghị",
    },
    decline: {
      title: "Không đồng ý mức giảm?",
      intro: `Không đồng ý thì bạn trả lại toàn bộ hàng của hóa đơn ${code}; HTX xem hàng rồi lập phiếu trả hàng. Gửi rồi không đổi được.`,
      confirm: "Không đồng ý, trả lại hàng",
    },
  };
  const open = move ? sheet[move] : null;

  return (
    <Section title="Bạn chọn cách xử lý">
      <div className="card form">
        <p className="form__intro">
          {suggestsCut ? (
            <>
              HTX đề nghị: <strong>{suggestion}</strong>. Bạn đồng ý, đề nghị mức khác, hoặc không đồng ý thì trả lại toàn bộ hàng.
            </>
          ) : suggestsReturn ? (
            "HTX đề nghị trả lại toàn bộ hàng. Bạn đồng ý, hoặc đề nghị một mức giảm giá."
          ) : (
            `HTX chấp nhận khiếu nại. Bạn chọn trả lại toàn bộ hàng, hoặc đề nghị HTX giảm giá cả hóa đơn (tối đa ${money(maxPriceCut(claim.invoiceTotal))}).`
          )}
        </p>
        <FormError text={error} />
        <Actions>
          {suggestsCut && (
            <Button fullWidth size="large" disabled={busy} onClick={() => setMove("accept")}>
              Đồng ý giảm {money(claim.offerAmount ?? 0)}
            </Button>
          )}
          {!suggestsCut && (
            <Button fullWidth size="large" disabled={busy} onClick={() => setMove(suggestsReturn ? "accept" : "return")}>
              {suggestsReturn ? "Đồng ý trả lại toàn bộ hàng" : "Trả lại toàn bộ hàng"}
            </Button>
          )}
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setMove("priceCut")}>
            {suggestsCut ? "Đề nghị mức giảm khác" : "Đề nghị giảm giá"}
          </Button>
          {suggestsCut && (
            <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setMove("decline")}>
              Không đồng ý, trả lại hàng
            </Button>
          )}
        </Actions>
      </div>
      <ClaimMoveSheet
        visible={open !== null}
        title={open?.title ?? ""}
        intro={open?.intro ?? ""}
        confirmText={open?.confirm ?? ""}
        maxAmount={move === "priceCut" ? maxPriceCut(claim.invoiceTotal) : null}
        busy={busy}
        onClose={() => setMove(null)}
        onConfirm={send}
      />
    </Section>
  );
}
