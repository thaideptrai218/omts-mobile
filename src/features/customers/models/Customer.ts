import type { Paged } from "@/models/Pagination";

/**
 * Hồ sơ khách hàng (thương lái) của HTX, SALE-04. Hợp đồng theo OMTS.Api `api/customers`, `api/customer-settings`
 * và `api/banks`. Tiền tính bằng đồng; ngày dạng "2026-10-25"; thời điểm là ISO có múi giờ.
 */
export type CustomerType = "Individual" | "Company";

export type Gender = "Male" | "Female" | "Other";

/**
 * Người mua trên hóa đơn điện tử: Organization (doanh nghiệp, tổ chức) cần tên, mã số thuế, email và địa chỉ; Individual (cá nhân)
 * cần tên và địa chỉ, mã số thuế cá nhân và email không bắt buộc; Consumer (người tiêu dùng) không ghi gì.
 */
export type InvoiceBuyerType = "Organization" | "Individual" | "Consumer";

/** Lọc trạng thái của danh sách; mặc định Đang dùng (đúng như các ô chọn khách hàng). */
export type CustomerStatusFilter = "InUse" | "Discontinued" | "All";

/** Ô "Lọc thêm" của danh sách: theo loại khách hàng, hoặc chỉ khách vượt hạn mức nợ. */
export type CustomerExtraFilter = "all" | CustomerType | "overDebtLimit";

/** Một dòng của `GET api/customers`. Số nợ và doanh số là null khi người xem không có quyền CUSTOMER_DEBTS View. */
export type CustomerListItem = {
  id: string;
  code: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  hasTraderAccount: boolean;
  rowVersion: string;
  statusId: number;
  status: string;
  customerType: CustomerType;
  gender: Gender | null;
  birthDate: string | null;
  phoneNumber2: string | null;
  email: string | null;
  facebook: string | null;
  province: string | null;
  ward: string | null;
  companyName: string | null;
  taxCode: string | null;
  note: string | null;
  photoUrl: string | null;
  lastTransactionAt: string | null;
  createdAt: string;
  createdBy: string | null;
  /** Lớn hơn 0 là khách còn nợ; nhỏ hơn 0 là HTX còn nợ lại khách. */
  currentDebt: number | null;
  totalSales: number | null;
  netSales: number | null;
  /** Cảnh báo nợ đang bật và khách vượt hạn mức tiền hoặc số ngày nợ. */
  overDebtLimit: boolean;
  overDebtAmount: boolean;
  overDebtDays: boolean;
  debtDays: number | null;
};

export type CustomerListSummary = {
  debt: number;
  totalSales: number;
  netSales: number;
};

export type CustomerListPage = Paged<CustomerListItem> & {
  summary: CustomerListSummary | null;
};

export type CustomerSearchParams = {
  search?: string;
  status?: CustomerStatusFilter;
  type?: CustomerType | null;
  overDebtLimit?: boolean;
  page?: number;
  pageSize?: number;
};

export type LinkedTraderAccount = {
  accountId: string;
  username: string | null;
  displayName: string;
};

/**
 * `GET api/customers/{id}`: hồ sơ đầy đủ, kể cả mã số thuế cá nhân (chỉ có ở màn chi tiết) và số nợ hiện tại. `provinceCode`,
 * `wardCode` là mã của danh mục đơn vị hành chính (null khi tên chỉ là chữ cũ chưa khớp danh mục). `companyName` chỉ có với người
 * mua Organization; `invoiceName` là tên trên hóa đơn của mọi loại người mua. Khi `invoiceAddressSameAsContact` thì các ô địa chỉ
 * hóa đơn để trống và địa chỉ liên hệ là địa chỉ hóa đơn.
 */
export type CustomerView = {
  id: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  address: string | null;
  note: string | null;
  /** Hồ sơ gắn tài khoản thương lái: số điện thoại theo tài khoản, nhân viên không đổi được (BR-SALE-04). */
  phoneLocked: boolean;
  traderAccount: LinkedTraderAccount | null;
  /** Có giá trị khi hồ sơ đã được gộp vào hồ sơ khác: chỉ xem, không sửa. */
  mergedIntoCustomerId: string | null;
  currentDebt: number;
  rowVersion: string;
  code: string;
  statusId: number;
  status: string;
  customerType: CustomerType;
  gender: Gender | null;
  birthDate: string | null;
  phoneNumber2: string | null;
  facebook: string | null;
  province: string | null;
  ward: string | null;
  companyName: string | null;
  taxCode: string | null;
  personalTaxId: string | null;
  bankBin: string | null;
  bankName: string | null;
  bankAccountNumber: string | null;
  photoUrl: string | null;
  createdAt: string;
  createdBy: string | null;
  /** Đã có hóa đơn, phiếu thu, điều chỉnh, yêu cầu mua hoặc tài khoản: chỉ ngừng dùng được, không xóa. */
  isUsed: boolean;
  provinceCode: number | null;
  wardCode: number | null;
  invoiceBuyerType: InvoiceBuyerType;
  invoiceName: string | null;
  invoiceAddressSameAsContact: boolean;
  invoiceProvinceCode: number | null;
  invoiceProvinceName: string | null;
  invoiceWardCode: number | null;
  invoiceWardName: string | null;
  invoiceStreet: string | null;
  invoiceEmail: string | null;
};

/**
 * Thân `POST api/customers` và `PUT api/customers/{id}`. Lưu là thay toàn bộ hồ sơ: trường để trống bị xóa, nên form
 * luôn gửi đủ mọi trường. Mã để trống thì hệ thống tự đặt (thêm mới) hoặc giữ mã cũ (sửa).
 * `provinceCode`, `wardCode` (và mã của địa chỉ hóa đơn) chỉ gửi lại khi tên tỉnh, phường không đổi; có mã phường thì phải có mã tỉnh.
 * Bỏ `invoiceBuyerType` là cách lưu của app cũ: có `companyName` thì người mua là Organization với địa chỉ liên hệ, không cần email.
 */
export type SaveCustomer = {
  name: string;
  phoneNumber: string | null;
  address: string | null;
  note: string | null;
  rowVersion?: string | null;
  code: string | null;
  customerType: CustomerType;
  gender: Gender | null;
  birthDate: string | null;
  phoneNumber2: string | null;
  email: string | null;
  facebook: string | null;
  province: string | null;
  ward: string | null;
  companyName: string | null;
  taxCode: string | null;
  bankBin: string | null;
  bankAccountNumber: string | null;
  provinceCode: number | null;
  wardCode: number | null;
  invoiceBuyerType?: InvoiceBuyerType;
  invoiceName: string | null;
  personalTaxId: string | null;
  invoiceAddressSameAsContact: boolean;
  invoiceProvinceCode: number | null;
  invoiceProvinceName: string | null;
  invoiceWardCode: number | null;
  invoiceWardName: string | null;
  invoiceStreet: string | null;
  invoiceEmail: string | null;
};

/** Trả về khi lưu hồ sơ (MSG-GEN-05). */
export type CustomerSaved = {
  customer: CustomerView;
  message: string;
  messageCode: string;
};

/** Các trường HTX bắt buộc thêm (tên và số điện thoại đầu luôn bắt buộc). `address` bắt cả địa chỉ, tỉnh và phường/xã. */
export type CustomerRequiredFields = {
  phoneNumber2: boolean;
  email: boolean;
  gender: boolean;
  birthDate: boolean;
  address: boolean;
  facebook: boolean;
  bank: boolean;
  taxCode: boolean;
};

/** `GET api/customer-settings`. */
export type CustomerSettings = {
  debtWarningEnabled: boolean;
  maxDebtAmount: number | null;
  maxDebtDays: number | null;
  allowMoreDebtOverLimit: boolean;
  noDebtForWalkIn: boolean;
  requiredFields: CustomerRequiredFields;
  rowVersion: string;
};

/** Một ngân hàng của `GET api/banks` (mọi tài khoản nhân viên đọc được). */
export type Bank = {
  bin: string;
  shortName: string;
  name: string;
};

/** Dữ liệu đang gõ của form hồ sơ: ô nhập giữ chuỗi, chưa chọn là chuỗi rỗng. */
export type CustomerDraft = {
  name: string;
  phoneNumber: string;
  code: string;
  customerType: CustomerType;
  gender: Gender | "";
  birthDate: string;
  phoneNumber2: string;
  email: string;
  facebook: string;
  address: string;
  province: string;
  ward: string;
  bankBin: string;
  bankAccountNumber: string;
  note: string;
  /** Thông tin xuất hóa đơn; `invoiceName` là tên đơn vị (Organization) hoặc họ tên (Individual). */
  invoiceBuyerType: InvoiceBuyerType;
  invoiceName: string;
  taxCode: string;
  personalTaxId: string;
  invoiceEmail: string;
  invoiceSameAsContact: boolean;
  invoiceStreet: string;
  invoiceWard: string;
  invoiceProvince: string;
};

/** Những gì form tải trước khi mở: hồ sơ (khi sửa), cài đặt trường bắt buộc, danh sách ngân hàng (null khi không tải được). */
export type CustomerFormData = {
  customer: CustomerView | null;
  settings: CustomerSettings;
  banks: Bank[] | null;
};

/* Gộp hồ sơ trùng (SALE-04.3) */
export type CustomerMergeParty = {
  id: string;
  name: string;
  phoneNumber: string | null;
  currentDebt: number;
  hasTraderAccount: boolean;
  rowVersion: string;
  code: string | null;
};

/** Số bản ghi của hồ sơ bị gộp sẽ chuyển sang hồ sơ giữ lại; `name` là tên tiếng Anh của backend. */
export type CustomerReferenceCount = {
  name: string;
  count: number;
};

/** `GET api/customers/{id}/merge-preview`: hai hồ sơ, số bản ghi chuyển sang, có cần xác nhận Chủ HTX đã đồng ý không. */
export type CustomerMergePreview = {
  kept: CustomerMergeParty;
  merged: CustomerMergeParty;
  countedWithKept: CustomerReferenceCount[];
  requiresOwnerApproval: boolean;
  confirmation: string | null;
  locksMergedAccount: boolean;
};

export type MergeCustomer = {
  mergedCustomerId: string;
  keptRowVersion: string;
  mergedRowVersion: string;
  ownerApproved: boolean;
};
