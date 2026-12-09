import type {
  CustomerDraft,
  CustomerFormData,
  CustomerRequiredFields,
  CustomerType,
  CustomerView,
  Gender,
  InvoiceBuyerType,
  SaveCustomer,
} from "@/features/customers/models/Customer";
import { useState } from "react";
import { Button, Input, Select, useNavigate, useParams, useSnackbar } from "zmp-ui";

import DateField from "@/components/DateField/DateField";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { MESSAGES } from "@/constants/messages";
import { useLoad } from "@/hooks/useLoad";
import { isApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";
import { createCustomer, getCustomer, getCustomerSettings, listBanks, updateCustomer } from "@/features/customers/services/customerService";
import { CUSTOMER_TYPE_TEXT, GENDER_TEXT, INVOICE_BUYER_TEXT, normalizePhone } from "@/features/customers/utils/customerText";

const CODE = /^[A-Za-z0-9_.-]{1,30}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Mã số thuế của doanh nghiệp, tổ chức: 10 số, chi nhánh thêm dấu gạch và 3 số (PartyInvoiceRules). */
const TAX_CODE = /^\d{10}(-\d{3})?$/;
/** Mã số thuế cá nhân: 10 số, hoặc 12 số CCCD (từ 1/7/2025 số CCCD là mã số thuế cá nhân). */
const PERSONAL_TAX_ID = /^(\d{10}|\d{12})$/;
const ACCOUNT_NUMBER = /^[0-9A-Za-z]{1,19}$/;

/** Thêm hoặc sửa hồ sơ khách hàng (`/manage/customers/new`, `/manage/customers/:id/edit`), SALE-04 bước 3 đến 7 và SALE-04.2. */
function CustomerFormPage() {
  const { id } = useParams();
  const { data, error, reload } = useLoad<CustomerFormData>(async () => {
    const [customer, settings, banks] = await Promise.all([
      id ? getCustomer(id) : Promise.resolve(null),
      getCustomerSettings(),
      // Không tải được danh sách ngân hàng thì form vẫn mở; khi lưu, tài khoản ngân hàng đang có được giữ nguyên.
      listBanks().catch(() => null),
    ]);
    return { customer, settings, banks };
  }, [id]);

  const title = id ? "Sửa khách hàng" : "Thêm khách hàng";

  // Form đặt nút chính ở chân trang nên tự dựng ManagePage; khung dưới chỉ dùng khi đang tải hoặc lỗi.
  if (data !== null) return <CustomerForm title={title} data={data} />;

  return (
    <ManagePage title={title}>
      <Loadable data={data} error={error} reload={() => void reload()}>
        {() => null}
      </Loadable>
    </ManagePage>
  );
}

function draftOf(c: CustomerView | null, required: CustomerRequiredFields): CustomerDraft {
  return {
    name: c?.name ?? "",
    phoneNumber: c?.phoneNumber ?? "",
    code: c?.code ?? "",
    customerType: c?.customerType ?? "Individual",
    gender: c?.gender ?? "",
    birthDate: c?.birthDate ?? "",
    phoneNumber2: c?.phoneNumber2 ?? "",
    email: c?.email ?? "",
    facebook: c?.facebook ?? "",
    address: c?.address ?? "",
    province: c?.province ?? "",
    ward: c?.ward ?? "",
    bankBin: c?.bankBin ?? "",
    bankAccountNumber: c?.bankAccountNumber ?? "",
    note: c?.note ?? "",
    // Hồ sơ mới: HTX bắt buộc mã số thuế thì mặc định người mua là doanh nghiệp, không thì người tiêu dùng (như bản web).
    invoiceBuyerType: c?.invoiceBuyerType ?? (required.taxCode ? "Organization" : "Consumer"),
    invoiceName: c?.invoiceName ?? c?.companyName ?? "",
    taxCode: c?.taxCode ?? "",
    personalTaxId: c?.personalTaxId ?? "",
    invoiceEmail: c?.invoiceEmail ?? "",
    invoiceSameAsContact: c?.invoiceAddressSameAsContact ?? true,
    invoiceStreet: c?.invoiceStreet ?? "",
    invoiceWard: c?.invoiceWardName ?? "",
    invoiceProvince: c?.invoiceProvinceName ?? "",
  };
}

const text = (value: string) => value.trim() || null;

/** Tên và mã tỉnh, phường đã lưu của một địa chỉ. */
type SavedPlace = { province: string | null; provinceCode: number | null; ward: string | null; wardCode: number | null };

/**
 * Mã tỉnh, phường của danh mục hành chính. Form chỉ có ô chữ nên gửi lại mã đã lưu khi tên chưa đổi; đổi tên tỉnh thì bỏ cả mã
 * phường, vì backend không nhận mã phường thiếu mã tỉnh. Tên mới không kèm mã được lưu dạng chữ (bản web nhắc chọn lại theo danh mục).
 */
function placeCodes(province: string, ward: string, saved: SavedPlace | null) {
  const provinceCode = saved && saved.provinceCode !== null && province.trim() === (saved.province ?? "").trim() ? saved.provinceCode : null;
  const wardCode = saved && provinceCode !== null && saved.wardCode !== null && ward.trim() === (saved.ward ?? "").trim() ? saved.wardCode : null;
  return { provinceCode, wardCode };
}

/**
 * Hồ sơ do app cũ lưu là Doanh nghiệp / Tổ chức nhưng chưa có email hóa đơn và lấy địa chỉ liên hệ làm địa chỉ hóa đơn. Lưu như
 * app cũ (không gửi loại người mua, gửi tên công ty) để backend giữ nguyên người mua mà không đòi email; người dùng nhập email hoặc
 * chọn địa chỉ hóa đơn khác thì lưu theo quy tắc mới.
 */
function isLegacyCompany(d: CustomerDraft, c: CustomerView | null) {
  return (
    !!c &&
    c.invoiceBuyerType === "Organization" &&
    !c.invoiceEmail &&
    c.invoiceAddressSameAsContact &&
    d.invoiceBuyerType === "Organization" &&
    !d.invoiceEmail.trim() &&
    d.invoiceSameAsContact
  );
}

/** Thân gửi API: lưu là thay toàn bộ hồ sơ, nên luôn gửi đủ mọi trường (trường trống là xóa). */
function bodyOf(d: CustomerDraft, customer: CustomerView | null): SaveCustomer {
  const contact = placeCodes(
    d.province,
    d.ward,
    customer && { province: customer.province, provinceCode: customer.provinceCode, ward: customer.ward, wardCode: customer.wardCode },
  );
  const type = d.invoiceBuyerType;
  const consumer = type === "Consumer";
  // Địa chỉ hóa đơn riêng chỉ có khi người mua có tên và không lấy địa chỉ liên hệ.
  const own = !consumer && !d.invoiceSameAsContact;
  const invoicePlace = own
    ? placeCodes(
        d.invoiceProvince,
        d.invoiceWard,
        customer && {
          province: customer.invoiceProvinceName,
          provinceCode: customer.invoiceProvinceCode,
          ward: customer.invoiceWardName,
          wardCode: customer.invoiceWardCode,
        },
      )
    : { provinceCode: null, wardCode: null };
  const legacy = isLegacyCompany(d, customer);
  return {
    name: d.name.trim(),
    // Hồ sơ gắn tài khoản thương lái: gửi lại đúng số cũ, chỉ thương lái tự đổi được (BR-SALE-04).
    phoneNumber: customer?.phoneLocked ? customer.phoneNumber : text(d.phoneNumber),
    address: text(d.address),
    note: text(d.note),
    rowVersion: customer?.rowVersion,
    code: text(d.code),
    customerType: d.customerType,
    gender: d.gender || null,
    birthDate: d.birthDate || null,
    phoneNumber2: text(d.phoneNumber2),
    email: text(d.email),
    facebook: text(d.facebook),
    province: text(d.province),
    ward: text(d.ward),
    provinceCode: contact.provinceCode,
    wardCode: contact.wardCode,
    bankBin: text(d.bankBin),
    bankAccountNumber: text(d.bankAccountNumber),
    ...(legacy ? {} : { invoiceBuyerType: type }),
    companyName: legacy ? text(d.invoiceName) : null,
    invoiceName: consumer ? null : text(d.invoiceName),
    taxCode: type === "Organization" ? text(d.taxCode) : null,
    personalTaxId: type === "Individual" ? text(d.personalTaxId) : null,
    invoiceAddressSameAsContact: !own,
    invoiceProvinceName: own ? text(d.invoiceProvince) : null,
    invoiceProvinceCode: invoicePlace.provinceCode,
    invoiceWardName: own ? text(d.invoiceWard) : null,
    invoiceWardCode: invoicePlace.wardCode,
    invoiceStreet: own ? text(d.invoiceStreet) : null,
    invoiceEmail: consumer ? null : text(d.invoiceEmail),
  };
}

/** Thông tin xuất hóa đơn theo quy tắc của backend (PartyInvoiceRules, CustomerEntries); trả câu báo lỗi đầu tiên, rỗng khi hợp lệ. */
function checkInvoice(d: CustomerDraft, required: CustomerRequiredFields, legacy: boolean): string {
  const type = d.invoiceBuyerType;
  if (type === "Consumer") {
    return required.taxCode
      ? "HTX yêu cầu mã số thuế: ở mục Thông tin xuất hóa đơn, chọn người mua Cá nhân hoặc Doanh nghiệp / Tổ chức rồi nhập mã số thuế."
      : "";
  }
  const organization = type === "Organization";
  if (!d.invoiceName.trim()) return MESSAGES.MSG01(organization ? "Tên đơn vị trên hóa đơn" : "Họ tên trên hóa đơn");
  if (organization) {
    const taxCode = d.taxCode.trim();
    // Hồ sơ cũ lưu theo cách cũ không bắt buộc mã số thuế, nhưng đã nhập thì phải đúng dạng.
    if ((taxCode || !legacy || required.taxCode) && !TAX_CODE.test(taxCode)) {
      return MESSAGES.MSG01("Mã số thuế (10 số, chi nhánh thêm dấu gạch và 3 số)");
    }
  } else {
    const personal = d.personalTaxId.trim();
    if ((personal || required.taxCode) && !PERSONAL_TAX_ID.test(personal)) return MESSAGES.MSG01("Mã số thuế cá nhân (10 số, hoặc 12 số CCCD)");
  }
  if (legacy) return "";
  const email = d.invoiceEmail.trim();
  if ((organization || email) && !EMAIL.test(email)) return MESSAGES.MSG01("Email nhận hóa đơn điện tử");
  if (d.invoiceSameAsContact) {
    if (!d.address.trim() || !d.ward.trim() || !d.province.trim()) {
      return "Địa chỉ trên hóa đơn lấy theo địa chỉ liên hệ: hãy nhập đủ địa chỉ, phường/xã và tỉnh/thành phố ở mục Liên hệ.";
    }
  } else if (!d.invoiceStreet.trim() || !d.invoiceWard.trim() || !d.invoiceProvince.trim()) {
    return "Hãy nhập đủ địa chỉ trên hóa đơn: số nhà, đường, phường/xã và tỉnh/thành phố.";
  }
  return "";
}

/** Kiểm tra tại chỗ theo đúng quy tắc của backend (CustomerEntries) để báo lỗi ngay; server vẫn kiểm tra lại. */
function check(d: CustomerDraft, required: CustomerRequiredFields, phoneLocked: boolean, legacy: boolean): string {
  const missing = (field: string) => MESSAGES.MSG01(field);
  if (!d.name.trim()) return missing("Tên khách hàng");
  if (!phoneLocked && !normalizePhone(d.phoneNumber)) return missing("Số điện thoại (10 số, bắt đầu bằng 0)");
  if (d.code.trim() && !CODE.test(d.code.trim())) return missing("Mã khách hàng (tối đa 30 chữ cái không dấu, số, dấu chấm, gạch)");
  if ((required.phoneNumber2 || d.phoneNumber2.trim()) && !normalizePhone(d.phoneNumber2)) return missing("Số điện thoại thứ hai");
  if ((required.email || d.email.trim()) && !EMAIL.test(d.email.trim())) return missing("Email");
  if (required.facebook && !d.facebook.trim()) return missing("Facebook");
  if (required.address && !d.address.trim()) return missing("Địa chỉ");
  if (required.address && !d.province.trim()) return missing("Tỉnh/thành phố");
  if (required.address && !d.ward.trim()) return missing("Phường/xã");
  if (required.gender && !d.gender) return missing("Giới tính");
  if (required.birthDate && !d.birthDate) return missing("Ngày sinh");
  const invoice = checkInvoice(d, required, legacy);
  if (invoice) return invoice;
  const hasBank = !!d.bankBin || !!d.bankAccountNumber.trim();
  if ((required.bank || hasBank) && !d.bankBin) return missing("Ngân hàng");
  if ((required.bank || hasBank) && !ACCOUNT_NUMBER.test(d.bankAccountNumber.trim())) return missing("Số tài khoản ngân hàng");
  return "";
}

function CustomerForm({ title, data }: { title: string; data: CustomerFormData }) {
  const navigate = useNavigate();
  const { openSnackbar } = useSnackbar();
  const { customer, settings, banks } = data;
  const required = settings.requiredFields;
  const phoneLocked = !!customer?.phoneLocked;
  const [draft, setDraft] = useState<CustomerDraft>(() => draftOf(customer, required));
  const [error, setError] = useState("");
  const [existingId, setExistingId] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (patch: Partial<CustomerDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError("");
    setExistingId("");
  };
  const label = (name: string, on: boolean) => (on ? `${name} (bắt buộc)` : name);
  const thisYear = new Date().getFullYear();
  const legacy = isLegacyCompany(draft, customer);
  const buyer = draft.invoiceBuyerType;
  // Ngân hàng đã lưu nhưng không có trong danh sách (danh sách đổi): vẫn hiện để không mất lựa chọn đang có.
  const bankKnown = !draft.bankBin || !!banks?.some((b) => b.bin === draft.bankBin);

  /** Đổi loại người mua; cá nhân chưa có tên trên hóa đơn thì lấy tên khách hàng. */
  const chooseBuyer = (next: InvoiceBuyerType) =>
    set({ invoiceBuyerType: next, invoiceName: draft.invoiceName || (next === "Individual" ? draft.name.trim() : "") });

  const save = async () => {
    const problem = check(draft, required, phoneLocked, legacy);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setExistingId("");
    setBusy(true);
    try {
      const body = bodyOf(draft, customer);
      const saved = customer ? await updateCustomer(customer.id, body) : await createCustomer(body);
      openSnackbar({ text: "Đã lưu hồ sơ khách hàng.", type: "success", duration: 4000 });
      navigate(`/manage/customers/${saved.customer.id}`, { replace: true });
    } catch (err) {
      setError(errorText(err));
      // MSG-GEN-02: số điện thoại hoặc mã đã thuộc hồ sơ khác; mở được hồ sơ đó thay vì tạo bản trùng (SALE-04.0.E2).
      const existing = isApiError(err) ? err.details.existingId : undefined;
      if (typeof existing === "string" && existing !== customer?.id) setExistingId(existing);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ManagePage
      title={title}
      footer={
        <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>
          Lưu hồ sơ
        </Button>
      }
    >
      <Section title="Thông tin chính">
        <div className="form card">
          <Input label="Tên khách hàng (bắt buộc)" value={draft.name} onChange={(e) => set({ name: e.target.value })} maxLength={200} disabled={busy} />
          <Input
            label={phoneLocked ? "Số điện thoại" : "Số điện thoại (bắt buộc)"}
            value={draft.phoneNumber}
            inputMode="tel"
            onChange={(e) => set({ phoneNumber: e.target.value })}
            maxLength={20}
            disabled={busy || phoneLocked}
            helperText={phoneLocked ? "Hồ sơ gắn tài khoản thương lái: chỉ thương lái tự đổi được số này." : undefined}
          />
          <Select label="Loại khách hàng" value={draft.customerType} onChange={(v) => set({ customerType: v as CustomerType })} closeOnSelect disabled={busy}>
            {(Object.keys(CUSTOMER_TYPE_TEXT) as CustomerType[]).map((k) => (
              <Select.Option key={k} value={k} title={CUSTOMER_TYPE_TEXT[k]} />
            ))}
          </Select>
          <Input
            label="Mã khách hàng"
            value={draft.code}
            onChange={(e) => set({ code: e.target.value })}
            maxLength={30}
            disabled={busy}
            helperText={customer ? "Để trống thì giữ mã cũ." : "Để trống thì hệ thống tự đặt mã."}
          />
        </div>
      </Section>

      <Section title="Liên hệ">
        <div className="form card">
          <Input label={label("Số điện thoại thứ hai", required.phoneNumber2)} value={draft.phoneNumber2} inputMode="tel" onChange={(e) => set({ phoneNumber2: e.target.value })} maxLength={20} disabled={busy} />
          <Input label={label("Email", required.email)} value={draft.email} inputMode="email" onChange={(e) => set({ email: e.target.value })} maxLength={254} disabled={busy} />
          <Input label={label("Facebook", required.facebook)} value={draft.facebook} onChange={(e) => set({ facebook: e.target.value })} maxLength={500} disabled={busy} />
          <Input label={label("Địa chỉ", required.address)} value={draft.address} onChange={(e) => set({ address: e.target.value })} maxLength={500} disabled={busy} />
          <Input label={label("Phường/xã", required.address)} value={draft.ward} onChange={(e) => set({ ward: e.target.value })} maxLength={100} disabled={busy} />
          <Input label={label("Tỉnh/thành phố", required.address)} value={draft.province} onChange={(e) => set({ province: e.target.value })} maxLength={100} disabled={busy} />
        </div>
      </Section>

      <Section title="Thông tin cá nhân">
        <div className="form card">
          <Select label={label("Giới tính", required.gender)} value={draft.gender} onChange={(v) => set({ gender: v as Gender | "" })} closeOnSelect disabled={busy}>
            <Select.Option value="" title="Không ghi" />
            {(Object.keys(GENDER_TEXT) as Gender[]).map((k) => (
              <Select.Option key={k} value={k} title={GENDER_TEXT[k]} />
            ))}
          </Select>
          <DateField label={label("Ngày sinh", required.birthDate)} value={draft.birthDate || null} onChange={(birthDate) => set({ birthDate })} disabled={busy} startYear={1900} endYear={thisYear} />
          {draft.birthDate && !required.birthDate && (
            <Button fullWidth variant="secondary" size="large" disabled={busy} onClick={() => set({ birthDate: "" })}>
              Xóa ngày sinh
            </Button>
          )}
        </div>
      </Section>

      <Section title="Thông tin xuất hóa đơn">
        <div className="form card">
          <Select label="Người mua trên hóa đơn" value={buyer} onChange={(v) => chooseBuyer(v as InvoiceBuyerType)} closeOnSelect disabled={busy}>
            {(Object.keys(INVOICE_BUYER_TEXT) as InvoiceBuyerType[]).map((k) => (
              <Select.Option key={k} value={k} title={INVOICE_BUYER_TEXT[k]} />
            ))}
          </Select>
          {buyer === "Consumer" && (
            <p className="form__hint">Hóa đơn ghi: Người mua không cung cấp thông tin. Khách cần hóa đơn ghi tên thì chọn Cá nhân hoặc Doanh nghiệp / Tổ chức.</p>
          )}
          {buyer === "Organization" && (
            <>
              <Input label="Tên đơn vị (bắt buộc)" value={draft.invoiceName} onChange={(e) => set({ invoiceName: e.target.value })} maxLength={200} disabled={busy} />
              <Input
                label={label("Mã số thuế", !legacy || required.taxCode)}
                value={draft.taxCode}
                onChange={(e) => set({ taxCode: e.target.value.replace(/\s/g, "") })}
                maxLength={14}
                disabled={busy}
                helperText="10 số; chi nhánh thêm dấu gạch và 3 số, ví dụ 0101234567-001."
              />
              <Input
                label={label("Email nhận hóa đơn điện tử", !legacy)}
                value={draft.invoiceEmail}
                inputMode="email"
                onChange={(e) => set({ invoiceEmail: e.target.value })}
                maxLength={254}
                disabled={busy}
                helperText={legacy ? "Hồ sơ cũ chưa có email nhận hóa đơn. Nên bổ sung; khi đã nhập email thì địa chỉ liên hệ phải đủ." : undefined}
              />
            </>
          )}
          {buyer === "Individual" && (
            <>
              <Input label="Họ tên trên hóa đơn (bắt buộc)" value={draft.invoiceName} onChange={(e) => set({ invoiceName: e.target.value })} maxLength={200} disabled={busy} />
              <Input
                label={label("Mã số thuế cá nhân", required.taxCode)}
                value={draft.personalTaxId}
                inputMode="numeric"
                onChange={(e) => set({ personalTaxId: e.target.value.replace(/\s/g, "") })}
                maxLength={12}
                disabled={busy}
                helperText="10 số, hoặc 12 số CCCD (từ 1/7/2025 số CCCD là mã số thuế cá nhân). Chỉ hiện ở hồ sơ này, không hiện ở danh sách."
              />
              <Input label="Email nhận hóa đơn" value={draft.invoiceEmail} inputMode="email" onChange={(e) => set({ invoiceEmail: e.target.value })} maxLength={254} disabled={busy} />
            </>
          )}
          {buyer !== "Consumer" && (
            <>
              <Select
                label="Địa chỉ trên hóa đơn"
                value={draft.invoiceSameAsContact ? "same" : "other"}
                onChange={(v) => set({ invoiceSameAsContact: v === "same" })}
                closeOnSelect
                disabled={busy}
              >
                <Select.Option value="same" title="Giống địa chỉ liên hệ" />
                <Select.Option value="other" title="Địa chỉ khác" />
              </Select>
              {draft.invoiceSameAsContact ? (
                !legacy && <p className="form__hint">Địa chỉ liên hệ phải có đủ địa chỉ, phường/xã và tỉnh/thành phố.</p>
              ) : (
                <>
                  <Input label="Số nhà, đường (bắt buộc)" value={draft.invoiceStreet} onChange={(e) => set({ invoiceStreet: e.target.value })} maxLength={500} disabled={busy} />
                  <Input label="Phường/xã (bắt buộc)" value={draft.invoiceWard} onChange={(e) => set({ invoiceWard: e.target.value })} maxLength={100} disabled={busy} />
                  <Input label="Tỉnh/thành phố (bắt buộc)" value={draft.invoiceProvince} onChange={(e) => set({ invoiceProvince: e.target.value })} maxLength={100} disabled={busy} />
                </>
              )}
            </>
          )}
        </div>
      </Section>

      <Section title="Tài khoản nhận tiền trả lại">
        <div className="form card">
          {banks ? (
            <>
              <Select label={label("Ngân hàng", required.bank)} value={draft.bankBin} onChange={(v) => set({ bankBin: String(v ?? "") })} closeOnSelect disabled={busy}>
                <Select.Option value="" title="Chưa có" />
                {!bankKnown && <Select.Option value={draft.bankBin} title={customer?.bankName ?? draft.bankBin} />}
                {banks.map((b) => (
                  <Select.Option key={b.bin} value={b.bin} title={`${b.shortName} · ${b.name}`} />
                ))}
              </Select>
              <Input label={label("Số tài khoản", required.bank)} value={draft.bankAccountNumber} inputMode="numeric" onChange={(e) => set({ bankAccountNumber: e.target.value })} maxLength={19} disabled={busy} />
            </>
          ) : (
            <p className="form__hint">
              {customer?.bankAccountNumber
                ? `${customer.bankName ?? customer.bankBin ?? "Ngân hàng"} · ${customer.bankAccountNumber}. `
                : "Chưa có tài khoản ngân hàng. "}
              Chưa tải được danh sách ngân hàng nên chưa đổi được tài khoản này; khi lưu, tài khoản đang có được giữ nguyên.
            </p>
          )}
        </div>
      </Section>

      <Section title="Ghi chú">
        <div className="form card">
          <Input.TextArea label="Ghi chú" value={draft.note} onChange={(e) => set({ note: e.target.value })} maxLength={1000} showCount disabled={busy} />
          <FormError text={error} />
          {existingId && (
            <Button fullWidth variant="secondary" size="large" onClick={() => navigate(`/manage/customers/${existingId}`)}>
              Mở hồ sơ đã có
            </Button>
          )}
        </div>
      </Section>
    </ManagePage>
  );
}

export default CustomerFormPage;
