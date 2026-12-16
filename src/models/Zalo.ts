/** Nguồn ảnh của bộ chọn ảnh Zalo: chụp ngay bằng camera hoặc chọn từ thư viện. */
export type PhotoSource = "camera" | "album";

/** Tham số của CheckoutSDK.createOrder; server tạo và ký, app truyền nguyên vẹn. */
export type CheckoutOrderParams = {
  amount: number;
  desc: string;
  item: Record<string, unknown>[];
  extradata: string;
  method: string;
  mac: string;
};

/** Dữ liệu sự kiện PAY_BY_CUSTOM_METHOD khi người dùng chọn phương thức riêng. */
export type CustomPaymentSelection = {
  method: string;
  orderId: string;
};

export type CustomPaymentEvent = {
  eventType?: string;
  data?: CustomPaymentSelection;
};
