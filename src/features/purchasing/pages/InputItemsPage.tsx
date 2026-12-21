import type { InputItem, InputItemGroup, SaveInputItem } from "@/features/purchasing/models/InputItem";
import { useState } from "react";
import { Button, Input, Select, Sheet } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { num, parseNumber } from "@/utils/format";
import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { useLoad } from "@/hooks/useLoad";
import { MESSAGES } from "@/constants/messages";
import { INPUT_GROUP, statusLabel } from "@/utils/labels";
import {
  createInputItem,
  listInputItems,
  listSeedProducts,
  listVatRates,
  setInputItemInUse,
  STATUS_IN_USE,
  updateInputItem,
} from "@/features/purchasing/services/purchasingService";
import { inputItemErrorText } from "@/features/purchasing/utils/purchaseErrorText";

/** Thời gian trưởng thành của con giống tối đa 3650 ngày (`FarmingInputItemService`). */
const MAX_MATURITY_DAYS = 3650;

/**
 * Danh mục vật tư dùng khi lập phiếu nhập: con giống, vật tư bè, khác. Thêm, sửa, ngừng dùng hoặc dùng lại trong
 * một sheet. Vật tư đã có phiếu nhập (`isUsed`) không đổi được mã, nhóm và đơn vị (backend kiểm tra). Con giống bắt buộc
 * chọn loại hàu bán ra, thời gian trưởng thành không bắt buộc.
 */
function InputItemsPage() {
  const [group, setGroup] = useState<InputItemGroup>("Material");
  const { data, error, reload, setData } = useLoad(() => listInputItems({ group }), [group]);
  const [editing, setEditing] = useState<InputItem | "new" | null>(null);

  const replace = (saved: InputItem) => {
    setData((items) => {
      if (!items) return items;
      if (saved.group !== group) return items.filter((x) => x.id !== saved.id);
      return items.some((x) => x.id === saved.id) ? items.map((x) => (x.id === saved.id ? saved : x)) : [...items, saved];
    });
  };

  return (
    <ManagePage
      title="Danh mục vật tư"
      footer={
        <Button fullWidth size="large" onClick={() => setEditing("new")}>
          Thêm vật tư
        </Button>
      }
    >
      <Chips
        options={(Object.keys(INPUT_GROUP) as InputItemGroup[]).map((k) => [k, INPUT_GROUP[k]])}
        value={group}
        onChange={setGroup}
      />
      <Loadable data={data} error={error} reload={() => void reload()}>
        {(items) =>
          items.length === 0 ? (
            <Empty icon="zi-list-2" title="Chưa có vật tư nào trong nhóm này" />
          ) : (
            <Rows>
              {items.map((x) => {
                const st = statusLabel(x.status);
                return (
                  <Row
                    key={x.id}
                    title={x.name}
                    meta={`${x.code} · tồn ${num(x.onHand, x.unit)}${x.product ? ` · ${x.product.name}` : ""}${x.description ? ` · ${x.description}` : ""}`}
                    badge={x.statusId !== STATUS_IN_USE ? <Badge text={st.text} tone={st.tone} /> : undefined}
                    onClick={() => setEditing(x)}
                  />
                );
              })}
            </Rows>
          )
        }
      </Loadable>

      <ItemSheet item={editing} defaultGroup={group} onClose={() => setEditing(null)} onSaved={replace} />
    </ManagePage>
  );
}

function ItemSheet({
  item,
  defaultGroup,
  onClose,
  onSaved,
}: {
  item: InputItem | "new" | null;
  defaultGroup: InputItemGroup;
  onClose: () => void;
  onSaved: (item: InputItem) => void;
}) {
  const existing = item && item !== "new" ? item : null;
  // Sheet của ZaUI không portal ra ngoài và khung có transform, nên sheet xác nhận phải đặt cạnh sheet sửa, không lồng bên trong.
  const [stopping, setStopping] = useState<(() => void) | null>(null);
  return (
    <>
      <Sheet visible={item !== null} onClose={onClose} autoHeight mask handler swipeToClose title={existing ? "Sửa vật tư" : "Thêm vật tư"}>
        {/* Đổi key để form nạp lại giá trị mỗi lần mở cho một vật tư khác. */}
        {item !== null && <ItemForm key={existing?.id ?? "new"} existing={existing} defaultGroup={defaultGroup} onClose={onClose} onSaved={onSaved} onAskStop={(stop) => setStopping(() => stop)} />}
      </Sheet>
      <ConfirmSheet
        visible={stopping !== null}
        title="Ngừng dùng vật tư này?"
        message={`${existing?.name ?? "Vật tư này"} sẽ không chọn được khi lập phiếu nhập mới. Có thể dùng lại sau.`}
        confirmText="Ngừng dùng vật tư"
        danger
        onClose={() => setStopping(null)}
        onConfirm={() => {
          stopping?.();
          setStopping(null);
        }}
      />
    </>
  );
}

function ItemForm({
  existing,
  defaultGroup,
  onClose,
  onSaved,
  onAskStop,
}: {
  existing: InputItem | null;
  defaultGroup: InputItemGroup;
  onClose: () => void;
  onSaved: (item: InputItem) => void;
  onAskStop: (stop: () => void) => void;
}) {
  const [code, setCode] = useState(existing?.code ?? "");
  const [name, setName] = useState(existing?.name ?? "");
  const [group, setGroup] = useState<InputItemGroup>(existing?.group ?? defaultGroup);
  const [unit, setUnit] = useState(existing?.unit ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [productId, setProductId] = useState(existing?.productId ?? "");
  const [maturityDays, setMaturityDays] = useState(existing?.maturityDays != null ? String(existing.maturityDays) : "");
  const savedVatId = existing && existing.group !== "Seed" ? existing.purchaseVatRateId : null;
  const [vatRateId, setVatRateId] = useState(savedVatId ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = Boolean(existing?.isUsed);
  const seed = group === "Seed";
  // Loại hàu chỉ cần khi là con giống: tải khi chọn nhóm Con giống.
  const products = useLoad(() => (seed ? listSeedProducts() : Promise.resolve([])), [seed]);
  // Con giống luôn không chịu thuế nên chỉ vật tư và hàng khác mới chọn thuế suất.
  const vatRates = useLoad(() => (seed ? Promise.resolve([]) : listVatRates()), [seed]);
  const shownVat = vatRateId || vatRates.data?.find((r) => r.isDefault)?.id;
  // Thuế suất đang gắn mà đã ngừng dùng: vẫn hiện để ô chọn không trống, và không gửi lại vì backend từ chối thuế suất đã ngừng.
  const keptVatId = !seed && savedVatId && vatRates.data && !vatRates.data.some((r) => r.id === savedVatId) ? savedVatId : null;
  // Loại hàu đang gắn mà đã ngừng dùng: vẫn hiện để ô chọn không trống; lưu thì backend báo để chọn loại khác.
  const keptProduct =
    existing?.product && products.data && !products.data.some((p) => p.id === existing.product?.id) ? existing.product : null;

  const submit = async (action: () => Promise<InputItem>) => {
    setError("");
    setBusy(true);
    try {
      onSaved(await action());
      onClose();
    } catch (err) {
      setError(inputItemErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!name.trim()) return setError(MESSAGES.MSG01("Tên"));
    if (!unit.trim()) return setError(MESSAGES.MSG01("Đơn vị"));
    if (seed && !productId) return setError(MESSAGES.MSG01("Loại hàu bán ra"));
    const daysText = seed ? maturityDays.trim() : "";
    const days = daysText ? parseNumber(daysText) : null;
    if (daysText && !(days !== null && Number.isInteger(days) && days >= 1 && days <= MAX_MATURITY_DAYS)) {
      return setError(`Thời gian trưởng thành phải là số ngày từ 1 đến ${MAX_MATURITY_DAYS}.`);
    }
    // Backend thay mọi trường khi lưu: gửi lại nhóm, ghi chú, định mức, giá vốn đã đặt trên web để không bị xóa.
    // Loại hàu và thời gian trưởng thành chỉ có nghĩa với con giống; backend xóa hai trường này ở các nhóm khác.
    const body: SaveInputItem = {
      code: code.trim() || null,
      name: name.trim(),
      group,
      unit: unit.trim(),
      description: description.trim() || null,
      notes: existing?.notes ?? null,
      itemGroupId: existing?.itemGroupId ?? null,
      minQuantity: existing?.minQuantity ?? null,
      maxQuantity: existing?.maxQuantity ?? null,
      costPrice: existing?.costPrice ?? null,
      productId: seed ? productId : null,
      maturityDays: days,
      purchaseVatRateId: seed || !vatRateId || vatRateId === savedVatId ? null : vatRateId,
      rowVersion: existing?.rowVersion,
    };
    void submit(() => (existing ? updateInputItem(existing.id, body) : createInputItem(body)));
  };

  const inUse = existing?.statusId === STATUS_IN_USE;

  return (
    <div className="sheet-form form">
      {locked && <p className="form__hint">Vật tư đã có trong phiếu nhập nên không đổi được mã, nhóm và đơn vị.</p>}
      <Input label="Mã" helperText={existing ? undefined : "Để trống thì hệ thống tự đặt mã."} value={code} onChange={(e) => setCode(e.target.value)} maxLength={30} disabled={busy || locked} />
      <Input label="Tên (bắt buộc)" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} disabled={busy} />
      <Select label="Nhóm" value={group} onChange={(v) => setGroup(v as InputItemGroup)} closeOnSelect disabled={busy || locked}>
        {(Object.keys(INPUT_GROUP) as InputItemGroup[]).map((k) => (
          <Select.Option key={k} value={k} title={INPUT_GROUP[k]} />
        ))}
      </Select>
      <Input label="Đơn vị (bắt buộc)" helperText="Ví dụ: cái, cuộn, kg…" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={50} disabled={busy || locked} />
      {!seed && (vatRates.error ? (
        <p className="form__hint">Chưa tải được danh sách thuế suất. Vẫn lưu được: vật tư giữ thuế suất đang có, vật tư mới nhận thuế suất mặc định.</p>
      ) : (
        <Select label="Thuế GTGT mua vào" helperText="Dòng mới của phiếu nhập lấy thuế suất này." placeholder={vatRates.data ? "Chọn thuế suất" : "Đang tải thuế suất…"}
          value={shownVat} onChange={(v) => setVatRateId(String(v ?? ""))} closeOnSelect disabled={busy || !vatRates.data}>
          {keptVatId && <Select.Option value={keptVatId} title={`${existing?.purchaseVatRateName ?? "Thuế suất cũ"} (ngừng dùng)`} />}
          {(vatRates.data ?? []).map((r) => (
            <Select.Option key={r.id} value={r.id} title={r.name} />
          ))}
        </Select>
      ))}
      {seed && (
        <>
          {products.error ? (
            <>
              <FormError text={products.error} />
              <Button fullWidth variant="secondary" size="large" disabled={busy} onClick={() => void products.reload()}>
                Tải lại loại hàu
              </Button>
            </>
          ) : (
            <Select
              label="Loại hàu bán ra (bắt buộc)"
              placeholder={products.data ? "Chọn loại hàu" : "Đang tải loại hàu…"}
              value={productId || undefined}
              onChange={(v) => setProductId(String(v ?? ""))}
              closeOnSelect
              disabled={busy || !products.data}
            >
              {keptProduct && <Select.Option value={keptProduct.id} title={`${keptProduct.name} (ngừng dùng)`} />}
              {(products.data ?? []).map((p) => (
                <Select.Option key={p.id} value={p.id} title={p.name} />
              ))}
            </Select>
          )}
          {products.data && products.data.length === 0 && !keptProduct && (
            <p className="form__hint">Chưa có loại hàu nào đang dùng. Thêm loại hàu ở danh mục sản phẩm trước.</p>
          )}
          <NumberInput
            label="Thời gian trưởng thành (ngày, không bắt buộc)"
            helperText="Số ngày từ lúc thả giống tới lúc thu hoạch được."
            value={maturityDays}
            onChange={setMaturityDays}
            disabled={busy}
          />
        </>
      )}
      <Input.TextArea label="Mô tả" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} showCount disabled={busy} />
      <FormError text={error} />
      <Button fullWidth size="large" loading={busy} disabled={busy} onClick={save}>
        Lưu
      </Button>
      {existing && (
        <Button
          fullWidth
          size="large"
          variant="tertiary"
          type={inUse ? "danger" : "highlight"}
          disabled={busy}
          onClick={() => {
            const toggle = () => void submit(() => setInputItemInUse(existing.id, !inUse));
            if (inUse) onAskStop(toggle);
            else toggle();
          }}
        >
          {inUse ? "Ngừng dùng vật tư này" : "Dùng lại vật tư này"}
        </Button>
      )}
    </div>
  );
}

export default InputItemsPage;
