import type { ZoneRef } from "@/features/organization/models/OrganizationZone";

/** Loại nhân viên (BR-LABOR-01): lao động thời vụ hoặc nhân viên. */
export type EmployeeType = "SeasonalWorker" | "Staff";

export type EmployeeGender = "Male" | "Female" | "Other";

export type JobTypeRef = {
  id: string;
  name: string;
  status: string;
};

export type EmployeeTypePeriod = {
  type: EmployeeType;
  effectiveFrom: string;
};

/** Tài khoản nhân viên gắn với hồ sơ; chỉ Chủ HTX đọc được. */
export type LinkedAccount = {
  id: string;
  username: string;
  displayName: string;
  status: string;
};

export type EmployeeListItem = {
  id: string;
  code: string | null;
  fullName: string;
  phoneNumber: string | null;
  employeeType: EmployeeType | null;
  jobTypes: JobTypeRef[];
  workingZones: ZoneRef[];
  account: LinkedAccount | null;
  status: string;
};

export type BankAccount = {
  bankName: string | null;
  accountNumber: string | null;
  accountHolderName: string | null;
};

/** Hồ sơ nhân viên. Các trường cá nhân (ngày sinh, địa chỉ, ngân hàng…) chỉ có khi `canMaintain`. */
export type EmployeeView = {
  id: string;
  code: string | null;
  fullName: string;
  phoneNumber: string | null;
  employeeType: EmployeeType | null;
  typeHistory: EmployeeTypePeriod[];
  jobTypes: JobTypeRef[];
  workingZones: ZoneRef[];
  status: string;
  /** Ngày làm việc cuối cùng; từ ngày hôm sau nhân viên là Đã nghỉ. */
  lastWorkingDay: string | null;
  canMaintain: boolean;
  hasStaffAccount: boolean;
  birthday: string | null;
  gender: EmployeeGender | null;
  /** Số CMND (9 số) hoặc CCCD (12 số). */
  idNumber: string | null;
  startDate: string | null;
  address: string | null;
  area: string | null;
  ward: string | null;
  otherInformation: string | null;
  notes: string | null;
  bankAccount: BankAccount | null;
  account: LinkedAccount | null;
  rowVersion: string;
  /** Mã tỉnh và mã phường/xã khi địa chỉ chọn từ danh mục đơn vị hành chính (trên web); null khi gõ tay. */
  provinceCode: number | null;
  wardCode: number | null;
};

/**
 * Thêm hoặc sửa nhân viên. Thêm thì bắt buộc loại nhân viên; loại Nhân viên phải có ít nhất một vùng (cả khi sửa), lao động thời vụ
 * không cần vùng (quyết định 25/11/2026). Sửa thì `jobTypeIds` thay cả danh sách
 * loại việc, nên phải gửi lại loại việc đang có. `ownerApproved` là câu trả lời của Quản lý vùng cho MSG-LABOR-01 khi thêm.
 * Số điện thoại bắt buộc khi nhân viên đang làm. Đổi loại nhân viên khi sửa phải kèm `employeeTypeFrom` (ngày loại mới bắt đầu).
 * `gender`, `startDate` null thì giữ giá trị đang có (không xóa được); `idNumber` null giữ số cũ, chuỗi rỗng xóa số cũ.
 * Lưu thay cả `provinceCode`, `wardCode`: không gửi thì mã địa chỉ chọn trên web bị xóa.
 */
export type SaveEmployee = {
  fullName: string;
  phoneNumber: string | null;
  birthday: string | null;
  gender: EmployeeGender | null;
  idNumber: string | null;
  startDate: string | null;
  address: string | null;
  area: string | null;
  ward: string | null;
  otherInformation: string | null;
  notes: string | null;
  workingZoneIds: string[];
  bankAccount: BankAccount | null;
  employeeType: EmployeeType | null;
  employeeTypeFrom: string | null;
  jobTypeIds: string[];
  ownerApproved: boolean;
  rowVersion: string | null;
  provinceCode: number | null;
  wardCode: number | null;
};

export type EmployeeSaved = {
  employee: EmployeeView;
  message: string | null;
};

export type EmploymentChanged = {
  employee: EmployeeView;
};

export type EmployeeForm = {
  fullName: string;
  employeeType: EmployeeType | null;
  /** Ngày loại nhân viên mới bắt đầu; chỉ dùng khi sửa và đổi loại. */
  employeeTypeFrom: string | null;
  phoneNumber: string;
  birthday: string | null;
  gender: EmployeeGender | null;
  idNumber: string;
  startDate: string | null;
  address: string;
  area: string;
  ward: string;
  otherInformation: string;
  notes: string;
  workingZoneIds: string[];
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
};

export type EmployeeStatusFilter = "working" | "left" | "all";

export type EmployeeSearchParams = {
  search?: string;
  statusId?: number | null;
  page: number;
  pageSize?: number;
};
