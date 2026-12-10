import type { InputItemGroup } from "@/features/purchasing/models/InputItem";
import type { PurchaseFormChoices as Choices, PurchaseFormLine as Line } from "@/features/purchasing/models/PurchaseForm";
import type { PurchaseReceiptKind, ReceiptView, SaveReceipt } from "@/features/purchasing/models/PurchaseReceipt";
import { useState } from "react";
import { Button, Icon, Input, Select, useNavigate, useParams } from "zmp-ui";

import { Actions } from "@/components/Actions/Actions";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import DateField from "@/components/DateField/DateField";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { MESSAGES } from "@/constants/messages";
import { useLoad } from "@/hooks/useLoad";
import { money, parseNumber, todayIso } from "@/utils/format";
import { INPUT_GROUP } from "@/utils/labels";
import {
  createReceipt,
  getReceipt,
  listInputItems,
  listSuppliers,
  RECEIPT_DRAFT,
  STATUS_IN_USE,
  updateReceipt,
} from "@/features/purchasing/services/purchasingService";
import { receiptErrorText } from "@/features/purchasing/utils/purchaseErrorText";
import { receiptFigures, receiptLineAmount } from "@/features/purchasing/utils/receiptMoney";

let lineKey = 0;
const emptyLine = (): Line => ({
  key: ++lineKey,
  itemId: "",
  quantity: "",
  unitPrice: "",
  discount: 0,
  itemUnitId: null,
  supplierLotCode: null,
  raft: null,
  vatRateId: null,
  vatPercent: null,
});

/** Các dòng của phiếu nháp thành dòng form; phiếu chưa có dòng nào thì để một dòng trống. */
const draftLines = (receipt: ReceiptView | null): Line[] =>
  receipt && receipt.lines.length > 0
    ? receipt.lines.map((l) => ({
        key: ++lineKey,
        itemId: l.itemId ?? "",
        quantity: l.quantity !== null ? String(l.quantity) : "",
        unitPrice: l.unitPrice !== null ? String(l.unitPrice) : "",
        discount: l.discount,
        itemUnitId: l.itemUnitId,
        supplierLotCode: l.supplierLotCode,
        raft: l.raft,
        vatRateId: l.vatRateId,
        vatPercent: l.vatPercent,
      }))
    : [emptyLine()];

/** Loại phiếu mà vật tư thuộc về: con giống vào phiếu giống, vật tư và hàng khác vào phiếu vật tư (`ReceiptKindRules`). */
const kindOf = (group: InputItemGroup | null): PurchaseReceiptKind | null => (group === null ? null : group === "Seed" ? "Seed" : "Supply");

/** Bè chỉ gắn được với dòng con giống hoặc vật tư (GBR-04); dòng hàng khác không gửi bè. */
const raftAllowed = (group: InputItemGroup | null) => group === "Seed" || group === "Material";

const KIND_HINT: Record<PurchaseReceiptKind, string> = {
  Seed: "Phiếu này nhập con giống nên các dòng chỉ chọn được con giống. Vật tư và hàng khác lập phiếu nhập riêng.",
  Supply: "Phiếu này nhập vật tư nên các dòng chỉ chọn được vật tư và hàng khác. Con giống lập phiếu nhập riêng.",
};

/**
 * Lập phiếu nhập mới hoặc sửa phiếu nháp (`/manage/purchases/new`, `/manage/purchases/:id/edit`). Lưu nháp chỉ cần nhà
 * cung cấp; "Lưu và hoàn tất" thì backend kiểm tra đủ (mỗi dòng có vật tư, số lượng, đơn giá; ngày không sau hôm nay) và phiếu
 * được tính vào công nợ, tồn kho. Một phiếu chỉ nhập con giống hoặc chỉ nhập vật tư và hàng khác. Vùng của phiếu, bè và thuế
 * suất của từng dòng đặt trên bản web; ở đây gửi lại nguyên giá trị đó vì lưu phiếu nháp thay cả phiếu. "Phải trả" tính như máy chủ:
 * tiền hàng − giảm giá cả phiếu + thuế GTGT mua vào của các dòng (con giống không chịu thuế).
 */
function PurchaseFormPage() {
  const { id } = useParams();
  const { data, error, reload } = useLoad<Choices>(async () => {
    const [suppliers, items, receipt] = await Promise.all([
      listSuppliers({ statusId: STATUS_IN_USE, pageSize: 100 }),
      listInputItems({ statusId: STATUS_IN_USE }),
      id ? getReceipt(id) : Promise.resolve(null),
    ]);
    return { suppliers: suppliers.items, items, receipt };
  }, [id]);

  const title = id ? "Sửa phiếu nhập" : "Lập phiếu nhập";

  // Form đặt nút chính ở chân trang nên tự dựng ManagePage; khung dưới dùng khi đang tải, lỗi hoặc phiếu không còn là nháp.
  if (data && (!data.receipt || data.receipt.statusId === RECEIPT_DRAFT)) return <ReceiptForm title={title} choices={data} />;

  return (
    <ManagePage title={title}>
      <Loadable data={data} error={error} reload={() => void reload()}>
        {() => <p className="form__intro">Chỉ sửa được phiếu nháp trên điện thoại. Phiếu đã hoàn tất sửa trên bản web.</p>}
      </Loadable>
    </ManagePage>
  );
}

function ReceiptForm({ title, choices }: { title: string; choices: Choices }) {
  const navigate = useNavigate();
  const receipt = choices.receipt;
  // Form chỉ dựng sau khi đã tải xong phiếu (xem PurchaseFormPage), nên lấy giá trị phiếu nháp ngay lúc khởi tạo. Đặt lại
  // sau khi hiện thì ô ngày vẫn hiện hôm nay: DatePicker của ZaUI chỉ chép giá trị vào trạng thái riêng lúc dựng.
  const [supplierId, setSupplierId] = useState(receipt?.supplier.id ?? "");
  const [receiptDate, setReceiptDate] = useState(receipt?.receiptDate ?? todayIso());
  const [lines, setLines] = useState<Line[]>(() => draftLines(receipt));
  const [discount, setDiscount] = useState(receipt?.discount ? String(receipt.discount) : "");
  const [notes, setNotes] = useState(receipt?.notes ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const updateLine = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  // Danh sách chọn chỉ có nhà cung cấp và vật tư đang dùng. Phiếu nháp có thể mang cái đã ngừng dùng: thêm lựa chọn riêng
  // cho nó để ô chọn không trống, và lấy nhóm, đơn vị từ dòng nháp.
  const draftSupplier = receipt && !choices.suppliers.some((s) => s.id === receipt.supplier.id) ? receipt.supplier : null;
  const draftItems = (receipt?.lines ?? []).filter(
    (x, i, all) => x.itemId && !choices.items.some((it) => it.id === x.itemId) && all.findIndex((y) => y.itemId === x.itemId) === i,
  );
  const draftLineOf = (l: Line) =>
    receipt?.lines.find((x) => x.itemId === l.itemId && x.itemUnitId === l.itemUnitId) ?? receipt?.lines.find((x) => x.itemId === l.itemId);

  const itemOf = (l: Line) => choices.items.find((x) => x.id === l.itemId);
  const groupOf = (l: Line) => itemOf(l)?.group ?? draftLineOf(l)?.group ?? null;
  const unitOf = (l: Line) => {
    const item = itemOf(l);
    if (!item) return draftLineOf(l)?.unit ?? "";
    return (l.itemUnitId && item.units.find((u) => u.id === l.itemUnitId)?.name) || item.unit;
  };
  // Loại của phiếu: phiếu nháp đã lưu giữ loại cố định; phiếu mới theo vật tư của các dòng khác, nên dòng duy nhất có vật tư
  // vẫn đổi được sang loại khác.
  const kindFor = (l: Line | null) =>
    receipt?.kind ?? lines.filter((x) => x !== l).map((x) => kindOf(groupOf(x))).find((k) => k !== null) ?? null;
  const receiptKind = kindFor(null);
  const lineAmount = (l: Line) => receiptLineAmount(parseNumber(l.quantity), parseNumber(l.unitPrice), l.discount);
  // Thuế suất máy chủ áp cho dòng khi lưu nháp: con giống luôn KCT; dòng chưa có thuế suất lấy thuế suất hiện tại của vật tư; dòng
  // nháp giữ thuế suất đã đặt (lấy phần trăm hiện tại khi đó vẫn là thuế suất của vật tư).
  const vatPercentOf = (l: Line) => {
    if (groupOf(l) === "Seed") return null;
    const item = itemOf(l);
    if (!l.vatRateId) return item?.purchaseVatPercent ?? null;
    return item && item.purchaseVatRateId === l.vatRateId ? item.purchaseVatPercent : l.vatPercent;
  };
  const discountValue = parseNumber(discount) ?? 0;
  const { total, vat, payable } = receiptFigures(lines.map((l) => ({ amount: lineAmount(l), percent: vatPercentOf(l) })), discountValue);

  const save = async (complete: boolean) => {
    if (!supplierId) return setError(MESSAGES.MSG01("Nhà cung cấp"));
    const filled = lines.filter((l) => l.itemId || l.quantity || l.unitPrice);
    if (complete && filled.length === 0) return setError(MESSAGES.MSG01("Dòng hàng"));
    for (const [i, l] of filled.entries()) {
      if (!l.itemId) return setError(MESSAGES.MSG01(`Vật tư ở dòng ${i + 1}`));
      if (complete && !(parseNumber(l.quantity) && parseNumber(l.quantity)! > 0)) return setError(MESSAGES.MSG01(`Số lượng ở dòng ${i + 1}`));
      if (complete && parseNumber(l.unitPrice) === null) return setError(MESSAGES.MSG01(`Đơn giá ở dòng ${i + 1}`));
    }
    if (!Number.isInteger(discountValue) || discountValue < 0) return setError(MESSAGES.MSG01("Giảm giá"));
    setError("");
    setBusy(true);
    const body: SaveReceipt = {
      supplierId,
      receiptDate: receiptDate || null,
      discount: discountValue,
      notes: notes.trim() || null,
      // Lưu phiếu nháp thay cả vùng: gửi lại vùng đặt trên web để không bị xóa.
      zoneId: receipt?.zone?.id ?? null,
      lines: filled.map((l) => ({
        itemId: l.itemId,
        quantity: parseNumber(l.quantity),
        unitPrice: parseNumber(l.unitPrice),
        discount: l.discount,
        itemUnitId: l.itemUnitId,
        // Mã lô giống chỉ có nghĩa với dòng giống (kể cả giống đã ngừng dùng của phiếu nháp).
        supplierLotCode: groupOf(l) === "Seed" ? l.supplierLotCode : null,
        // Bè chỉ gắn được với dòng giống hoặc vật tư; thuế suất của dòng nháp gửi lại, dòng mới lấy thuế suất của vật tư.
        raftId: raftAllowed(groupOf(l)) ? (l.raft?.id ?? null) : null,
        vatRateId: l.vatRateId,
      })),
      complete,
      rowVersion: receipt?.rowVersion,
    };
    try {
      const saved = receipt ? await updateReceipt(receipt.id, body) : await createReceipt(body);
      navigate(`/manage/purchases/${saved.id}`, { replace: true });
    } catch (err) {
      setError(receiptErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  // Phiếu còn thiếu thì để save báo lỗi như cũ (chưa gửi gì lên server); đủ rồi mới hỏi lại trước khi hoàn tất.
  const askComplete = () => {
    const filled = lines.filter((l) => l.itemId || l.quantity || l.unitPrice);
    if (!supplierId || filled.length === 0 || filled.some((l) => !l.itemId || !parseNumber(l.quantity) || parseNumber(l.unitPrice) === null)) {
      void save(true);
      return;
    }
    setConfirming(true);
  };

  const supplierName = choices.suppliers.find((s) => s.id === supplierId)?.name ?? receipt?.supplier.name;

  return (
    <ManagePage
      title={title}
      footer={
        <Button fullWidth size="large" loading={busy} disabled={busy} onClick={askComplete}>
          Lưu và hoàn tất
        </Button>
      }
    >
      <div className="form">
        <Section step={1} title="Thông tin chung">
          <div className="form card">
            <Select label="Nhà cung cấp (bắt buộc)" placeholder="Chọn nhà cung cấp" value={supplierId || undefined} onChange={(v) => setSupplierId(String(v))} closeOnSelect disabled={busy}>
              {draftSupplier && <Select.Option value={draftSupplier.id} title={`${draftSupplier.name ?? "Nhà cung cấp"} (ngừng dùng)`} />}
              {choices.suppliers.map((s) => (
                <Select.Option key={s.id} value={s.id} title={s.name} />
              ))}
            </Select>
            <DateField label="Ngày nhập" value={receiptDate} onChange={setReceiptDate} disabled={busy} />
            {receipt?.zone && <p className="form__hint">Vùng nuôi {receipt.zone.name ?? receipt.zone.code} (đặt trên web).</p>}
          </div>
        </Section>

        <Section step={2} title="Hàng mua">
          <div className="form">
            {receiptKind && <p className="form__hint">{KIND_HINT[receiptKind]}</p>}
            {lines.map((l, i) => {
              const amount = lineAmount(l);
              const unit = unitOf(l);
              const kind = kindFor(l);
              // Chỉ vật tư cùng loại với phiếu; vật tư đang chọn luôn có trong danh sách để ô chọn không trống.
              const options = choices.items.filter((x) => !kind || kindOf(x.group) === kind || x.id === l.itemId);
              return (
                <div key={l.key} className="line-item card">
                  <div className="line-item__head">
                    <span>Dòng {i + 1}</span>
                  </div>
                  <Select
                    label="Vật tư (bắt buộc)"
                    placeholder="Chọn vật tư"
                    value={l.itemId || undefined}
                    // Đổi vật tư thì đơn vị và thuế suất cũ không còn đúng: về đơn vị gốc và thuế suất của vật tư mới.
                    onChange={(v) => {
                      if (String(v) !== l.itemId) updateLine(l.key, { itemId: String(v), itemUnitId: null, vatRateId: null, vatPercent: null });
                    }}
                    closeOnSelect
                    disabled={busy}
                  >
                    {draftItems.map((x) => (
                      <Select.Option key={x.itemId} value={x.itemId ?? ""} title={`${x.itemName ?? x.itemCode ?? "Vật tư"} (ngừng dùng)`} />
                    ))}
                    {options.map((x) => (
                      <Select.Option key={x.id} value={x.id} title={`${x.name} (${INPUT_GROUP[x.group] ?? x.group})`} />
                    ))}
                  </Select>
                  <NumberInput label={`Số lượng${unit ? ` (${unit})` : ""}`} value={l.quantity} onChange={(v) => updateLine(l.key, { quantity: v })} disabled={busy} decimal />
                  <NumberInput label={`Đơn giá (đồng${unit ? ` mỗi ${unit}` : ""})`} value={l.unitPrice} onChange={(v) => updateLine(l.key, { unitPrice: v })} disabled={busy} />
                  {l.discount > 0 && <p className="form__hint">Giảm {money(l.discount)} mỗi {unit || "đơn vị"} (đặt trên web).</p>}
                  {l.raft && raftAllowed(groupOf(l)) && <p className="form__hint">Gắn bè {l.raft.code} (đặt trên web).</p>}
                  {amount > 0 && <p className="form__hint">Thành tiền {money(amount)}</p>}
                  {lines.length > 1 && (
                    <Actions>
                      <Button fullWidth variant="secondary" type="danger" size="large" disabled={busy} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                        Bỏ dòng {i + 1}
                      </Button>
                    </Actions>
                  )}
                </div>
              );
            })}
            <Button
              fullWidth
              variant="secondary"
              size="large"
              prefixIcon={<Icon icon="zi-plus" />}
              disabled={busy}
              onClick={() => setLines((ls) => [...ls, emptyLine()])}
            >
              Thêm dòng hàng
            </Button>
          </div>
        </Section>

        <Section step={3} title="Tiền và ghi chú">
          <div className="form">
            <Facts
              items={[
                ["Tiền hàng", money(total)],
                ["Giảm giá cả phiếu", discountValue > 0 ? money(discountValue) : null],
                // Phiếu giống không chịu thuế GTGT (KCT), như bản web.
                ["Thuế GTGT", receiptKind === "Seed" ? "KCT" : money(vat)],
                ["Phải trả", money(payable)],
              ]}
            />
            <div className="form card">
              <NumberInput label="Giảm giá cả phiếu (đồng, không bắt buộc)" value={discount} onChange={setDiscount} disabled={busy} />
              <Input.TextArea label="Ghi chú (không bắt buộc)" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} showCount disabled={busy} />
            </div>
            <p className="form__hint">Trả tiền nhà cung cấp ghi ở màn chi tiết phiếu sau khi hoàn tất, hoặc ở màn công nợ nhà cung cấp.</p>
          </div>
        </Section>

        <FormError text={error} />
        <Button fullWidth variant="secondary" size="large" loading={busy} disabled={busy} onClick={() => void save(false)}>
          Lưu nháp
        </Button>
      </div>

      <ConfirmSheet
        visible={confirming}
        title="Hoàn tất phiếu nhập?"
        message={
          <div className="form">
            <Facts
              items={[
                ["Nhà cung cấp", supplierName],
                ["Tổng phải trả", money(payable)],
              ]}
            />
            <p>Phiếu hoàn tất được tính vào công nợ nhà cung cấp và tồn kho.</p>
          </div>
        }
        confirmText="Lưu và hoàn tất"
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          // Đóng sheet trước để lỗi từ server hiện ở FormError của form.
          setConfirming(false);
          void save(true);
        }}
      />
    </ManagePage>
  );
}

export default PurchaseFormPage;
