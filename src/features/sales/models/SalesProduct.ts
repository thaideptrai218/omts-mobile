export type SalesProduct = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  inUse: boolean;
  availableForPurchase: boolean;
  rowVersion: string;
  /** Số kg ước tính một lồng (đơn vị Lồng của sản phẩm, không có thì kg trung bình mỗi lồng của HTX); null với backend cũ. Không có giá (SALE-01). */
  kgPerCage?: number | null;
};

export type SaveSalesProduct = {
  code: string;
  name: string;
  description: string;
  inUse: boolean;
  /** Giá bán mỗi kg, số đồng lớn hơn 0. Bắt buộc khi tạo; khi sửa bỏ trống thì giữ giá hiện tại. */
  unitPrice?: number;
  rowVersion?: string;
};

/** Một đơn vị bán của sản phẩm (kg là đơn vị gốc). `salePrice`: giá niêm yết của một đơn vị, chưa có thuế GTGT. */
export type OrderProductUnit = {
  unitId: string;
  name: string;
  factor: number;
  isBase: boolean;
  salePrice: number | null;
  /** Lồng ước tính của sản phẩm không có đơn vị Lồng: đặt theo lồng, giá theo kg, và đơn lưu bằng kg (số lồng × `factor`) như đơn từ yêu cầu mua. */
  estimatedCage?: boolean;
};

/**
 * Sản phẩm để chọn khi tạo đơn (`GET api/products`): Chủ HTX và người được tạo đơn đọc được giá. `unitPrice` là giá niêm yết mỗi kg;
 * `salesVatPercent` là thuế GTGT bán ra (null là không chịu thuế).
 */
export type OrderProduct = {
  id: string;
  code: string;
  name: string;
  unitPrice: number | null;
  statusId: number;
  units: OrderProductUnit[];
  salesVatRateName?: string | null;
  salesVatPercent?: number | null;
};
