import type { InvoiceClaimBlock, QualityClaimDraft } from "@/features/claims/models/QualityClaim";
import type { MyInvoiceRow } from "@/features/sales/models/SalesInvoice";
import type { Paged } from "@/models/Pagination";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Input, useLocation, useNavigate, useSnackbar } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { useLoad } from "@/hooks/useLoad";
import { usePaged } from "@/hooks/usePaged";
import { choosePhoto } from "@/services/zaloService";
import { errorText } from "@/utils/errorText";
import { date, money, num } from "@/utils/format";
import { ClaimsGate } from "@/features/claims/components/ClaimsGate/ClaimsGate";
import { CLAIM_LIMITS, claimDraftError, myClaimBlocks, preparePhoto, submitClaim } from "@/features/claims/services/claimService";
import { CLAIM_BLOCK_TEXT, claimWindowOver, claimWindowOverText, invoiceClaimOption } from "@/features/claims/utils/claimText";
import { myInvoice, myInvoices } from "@/features/sales/services/invoiceService";
import "@/features/claims/styles/claims.scss";

/**
 * CLAIM-01: thương lái gửi khiếu nại chất lượng về một hóa đơn của mình (`/account/claims/new?invoice=<id>`), mô tả và 1 đến 10
 * ảnh (BR-CLAIM-01). Không có `invoice` thì chọn hóa đơn trước. Chủ HTX nhận thông báo MSG-CLAIM-01.
 * Hóa đơn đã hủy, đã trả hàng hoặc đang có khiếu nại chưa xong thì không mở form (server cũng chặn, MSG-GEN-09).
 */
export default function ClaimFormPage() {
  return (
    <ClaimsGate mode="trader">
      <ClaimForm />
    </ClaimsGate>
  );
}

function ClaimForm() {
  const fromQuery = new URLSearchParams(useLocation().search).get("invoice");
  const [invoiceId, setInvoiceId] = useState(fromQuery);
  if (!invoiceId) return <InvoicePicker onPick={setInvoiceId} />;
  // Mở từ hóa đơn thì "Quay lại" về hóa đơn; chọn ở màn này thì quay về danh sách hóa đơn để chọn lại.
  return <ClaimEditor key={invoiceId} invoiceId={invoiceId} onBack={fromQuery ? undefined : () => setInvoiceId(null)} />;
}

/** Trang danh sách hóa đơn để chọn, cùng các hóa đơn đã ẩn tới trang này. */
type PickerCursor = { blocks: Map<string, InvoiceClaimBlock>; nextPage: number; hidden: number };

/**
 * Chọn hóa đơn cần khiếu nại. Hóa đơn đã hủy hoặc đã trả hàng không hiện; hóa đơn đang có khiếu nại chưa xong thì hiện nhãn, bấm vào
 * mở khiếu nại đó. Trang server có hóa đơn bị ẩn thì tổng số trừ đi số đã ẩn, nên "Tải thêm" vẫn đúng; trang ẩn hết thì đọc tiếp trang sau.
 */
function InvoicePicker({ onPick }: { onPick: (id: string) => void }) {
  const navigate = useNavigate();
  const [blocks, setBlocks] = useState<Map<string, InvoiceClaimBlock>>(new Map());
  const cursor = useRef<PickerCursor>({ blocks: new Map(), nextPage: 1, hidden: 0 });

  const fetchPage = useCallback(async (page: number): Promise<Paged<MyInvoiceRow>> => {
    // Trang 1 tải khiếu nại trước khi lọc hóa đơn. Giữ vị trí cũ nếu tải lỗi để thử lại đúng trang.
    const at = page === 1 ? { blocks: await myClaimBlocks(), nextPage: 1, hidden: 0 } : { ...cursor.current };
    let found: Paged<MyInvoiceRow>;
    let shown: MyInvoiceRow[];
    do {
      found = (await myInvoices(at.nextPage)).page;
      at.nextPage += 1;
      shown = found.items.filter((r) => r.isPaid !== null && at.blocks.get(r.id)?.reason !== "returned");
      at.hidden += found.items.length - shown.length;
    } while (shown.length === 0 && found.items.length > 0 && (at.nextPage - 1) * found.pageSize < found.total);
    cursor.current = at;
    if (page === 1) setBlocks(at.blocks);
    return { ...found, items: shown, total: Math.max(0, found.total - at.hidden) };
  }, []);
  const list = usePaged(fetchPage);

  return (
    <ManagePage title="Gửi khiếu nại">
      <p className="form__intro claim-intro">
        Chọn hóa đơn có hàng bị lỗi. Mỗi lần gửi khiếu nại cho một hóa đơn. Hóa đơn đã hủy hoặc đã trả hàng không hiện ở đây.
      </p>
      <PagedList list={list} unit="hóa đơn" emptyIcon="zi-file" emptyTitle="Không có hóa đơn để khiếu nại"
        emptyText="Khiếu nại gửi theo hóa đơn HTX đã lập cho bạn, trừ hóa đơn đã hủy hoặc đã trả hàng.">
        {(row) => {
          const waiting = blocks.get(row.id);
          return (
            <Row
              key={row.id}
              title={`${row.code} · ${money(row.total)}`}
              meta={`${date(row.invoiceDate)} · ${num(row.totalKg, "kg")}`}
              badge={waiting ? <Badge text="Đang khiếu nại" tone="warning" /> : claimWindowOver(row.claimDeadline) ? <Badge text="Quá hạn" tone="neutral" /> : undefined}
              onClick={() => (waiting ? navigate(`/account/claims/${waiting.claimId}`) : onPick(row.id))}
            />
          );
        }}
      </PagedList>
    </ManagePage>
  );
}

function ClaimEditor({ invoiceId, onBack }: { invoiceId: string; onBack?: () => void }) {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const invoice = useLoad(() => myInvoice(invoiceId), [invoiceId]);
  const blocks = useLoad(myClaimBlocks, [], err => `Không tải được khiếu nại. ${errorText(err)}`);
  const loaded = invoice.data;
  const cancelled = loaded?.isPaid === null;
  const option = invoiceClaimOption(invoiceId, loaded?.claimDeadline, blocks.data);
  const blocked = option.kind === "blocked" ? option.block : null;
  const [draft, setDraft] = useState<QualityClaimDraft>({ description: "", photos: [] });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Không khóa nút trong lúc chọn ảnh: người dùng đóng bộ chọn ảnh thì SDK không báo, nút sẽ bị khóa mãi.
  const addPhoto = async () => {
    let photo: Blob | null;
    try {
      photo = await choosePhoto();
    } catch {
      setError("Chưa lấy được ảnh. Vui lòng thử lại.");
      return;
    }
    if (!photo) return;
    try {
      const ready = await preparePhoto(photo);
      setDraft((d) => ({ ...d, photos: [...d.photos, ready] }));
      setError("");
    } catch {
      setError("Không đọc được ảnh này. Hãy chụp lại hoặc chọn ảnh khác.");
    }
  };

  const send = async () => {
    if (!loaded || cancelled || option.kind !== "ready" || busy) return;
    const problem = claimDraftError(draft);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const saved = await submitClaim(invoiceId, draft);
      openSnackbar({ text: "Đã gửi khiếu nại. HTX sẽ kiểm tra và trả lời bạn.", type: "success", duration: 4000 });
      navigate(`/account/claims/${saved.claim.id}`, { replace: true });
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <ManagePage
      title="Gửi khiếu nại"
      onBack={onBack}
      footer={
        loaded && blocked ? (
          <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/account/claims/${blocked.claimId}`)}>
            Xem khiếu nại của hóa đơn này
          </Button>
        ) : loaded && !cancelled && option.kind === "ready" ? (
          <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void send()}>
            Gửi khiếu nại
          </Button>
        ) : undefined
      }
    >
      <Loadable data={loaded} error={invoice.error} reload={() => void invoice.reload()}>
        {(inv) => (
          <>
            <Facts
              items={[
                ["Hóa đơn", inv.code],
                ["Ngày", date(inv.invoiceDate)],
                ["Tổng khối lượng", num(inv.totalKg, "kg")],
                ["Tổng tiền", money(inv.total)],
              ]}
            />
            {option.kind === "pending" ? (
              <Loadable data={blocks.data} error={blocks.error} reload={() => void blocks.reload()}>{() => null}</Loadable>
            ) : cancelled || blocked || option.kind === "late" ? (
              <p className="card form__intro">
                {blocked ? CLAIM_BLOCK_TEXT[blocked.reason] : cancelled ? "Hóa đơn này đã hủy nên không gửi khiếu nại được." : claimWindowOverText(inv.claimDeadline)}
              </p>
            ) : (
              <div className="card form">
                <Input.TextArea
                  label="1. Hàng bị lỗi thế nào? (bắt buộc)"
                  placeholder="Ví dụ: khoảng 50 kg hàu chết khi về tới kho"
                  value={draft.description}
                  maxLength={CLAIM_LIMITS.description}
                  showCount
                  disabled={busy}
                  onChange={(e) => {
                    const description = e.target.value;
                    setDraft((d) => ({ ...d, description }));
                    setError("");
                  }}
                />
                <p className="form__intro">
                  2. Ảnh hàng bị lỗi (bắt buộc, từ 1 đến {CLAIM_LIMITS.photos} ảnh). Đã có {num(draft.photos.length, "ảnh")}. Chỉ bạn và HTX xem được
                  các ảnh này.
                </p>
                <div className="claim-photos">
                  {draft.photos.map((photo, i) => (
                    <NewPhotoTile
                      key={`photo-${i}`}
                      photo={photo}
                      index={i}
                      disabled={busy}
                      onRemove={() => setDraft((d) => ({ ...d, photos: d.photos.filter((_, j) => j !== i) }))}
                    />
                  ))}
                </div>
                {draft.photos.length < CLAIM_LIMITS.photos && (
                  <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => void addPhoto()}>
                    Chụp hoặc chọn ảnh
                  </Button>
                )}
                <FormError text={error} />
              </div>
            )}
          </>
        )}
      </Loadable>
    </ManagePage>
  );
}

/** Ảnh vừa chụp: tạo link tạm để xem trước, xóa link khi bỏ ảnh hoặc rời màn. */
function NewPhotoTile({ photo, index, disabled, onRemove }: { photo: Blob; index: number; disabled: boolean; onRemove: () => void }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(photo);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  if (!src) return null;
  return (
    <div className="claim-photo-tile">
      <img className="claim-photo" src={src} alt={`Ảnh ${index + 1} sẽ gửi`} />
      <Button variant="tertiary" type="danger" disabled={disabled} onClick={onRemove}>
        Bỏ ảnh
      </Button>
    </div>
  );
}
