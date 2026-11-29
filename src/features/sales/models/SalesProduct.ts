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
