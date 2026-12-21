/** Loại vật tư của backend (`InputItemGroup`): con giống, vật tư, khác. Loại cố định khi vật tư đã được dùng. */
export type InputItemGroup = "Seed" | "Material" | "Other";

/** Một đơn vị của vật tư: `factor` là số đơn vị gốc trong đơn vị này; đơn vị gốc có `factor` 1. */
export type InputItemUnit = {
  id: string;
  unitId: string;
  name: string;
  factor: number;
  code: string;
  isBase: boolean;
  isUsed: boolean;
};

/** Loại hàu bán ra khi nuôi con giống này ("Loại hàu bán ra"); chỉ con giống có. */
export type ItemProduct = {
  id: string;
  code: string;
  name: string;
};

/** Một loại hàu để chọn cho con giống (`GET api/products`, chỉ loại đang dùng); chỉ phần màn hình cần. */
export type SeedProductOption = {
  id: string;
  code: string;
  name: string;
  statusId: number;
};

/* Danh mục vật tư (`api/farming-input-items`) */
export type InputItem = {
  id: string;
  code: string;
  name: string;
  group: InputItemGroup;
  itemGroupId: string | null;
  itemGroupName: string | null;
  /** Tên đơn vị gốc. */
  unit: string;
  units: InputItemUnit[];
  description: string | null;
  notes: string | null;
  photoUrl: string | null;
  minQuantity: number | null;
  maxQuantity: number | null;
  costPrice: number | null;
  lastPurchasePrice: number | null;
  /** Tồn kho theo đơn vị gốc. */
  onHand: number;
  stockValue: number;
  isUsed: boolean;
  statusId: number;
  status: string;
  createdAt: string;
  createdBy: string | null;
  rowVersion: string;
  /** Loại hàu bán ra của con giống; null với vật tư và hàng khác. */
  productId: string | null;
  productName: string | null;
  product: ItemProduct | null;
  /** Số ngày từ lúc thả giống tới lúc thu hoạch được (1 đến 3650) của con giống; không bắt buộc. */
  maturityDays: number | null;
  /** Thuế suất GTGT mua vào hiện tại của vật tư (dòng mới của phiếu nhập lấy thuế suất này); `purchaseVatPercent` null là KCT. */
  purchaseVatRateId: string | null;
  purchaseVatRateName: string | null;
  purchaseVatPercent: number | null;
};

/**
 * Lưu vật tư. Backend thay mọi trường: trường không gửi bị xóa, trừ `code` (rỗng thì giữ mã cũ hoặc tự đặt mã mới) và
 * danh sách đơn vị. Vì vậy khi sửa, các trường mobile không có ô nhập (nhóm, ghi chú, định mức, giá vốn) phải gửi lại giá trị cũ.
 * Con giống bắt buộc có `productId` (loại hàu đang dùng); `productId` và `maturityDays` bị bỏ qua với các loại khác.
 */
export type SaveInputItem = {
  code: string | null;
  name: string;
  group: InputItemGroup;
  unit: string;
  description: string | null;
  notes: string | null;
  itemGroupId: string | null;
  minQuantity: number | null;
  maxQuantity: number | null;
  costPrice: number | null;
  productId: string | null;
  maturityDays: number | null;
  /** Thuế suất đang dùng của HTX; null thì giữ thuế suất cũ, vật tư mới nhận thuế suất mặc định. Con giống luôn không chịu thuế. */
  purchaseVatRateId: string | null;
  rowVersion?: string | null;
};

export type InputItemSearchParams = {
  group?: InputItemGroup | null;
  statusId?: number | null;
};
