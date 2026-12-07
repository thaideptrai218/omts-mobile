import type { CheckoutOrderParams, CustomPaymentEvent, CustomPaymentSelection, FakeZalo, FakeZaloWindow, PhotoSource } from "@/models/Zalo";
import {
  CheckoutSDK, chooseImage, configAppView, EventName, events, getAccessToken, getLocation, getPhoneNumber, keepScreen, openChat, openDocument, openPermissionSetting, openPhone,
  saveImageToGallery, scanQRCode,
} from "zmp-sdk/apis";

/**
 * Gọi lại đúng cấu hình khung của `app-config.json` (thanh trạng thái trong suốt, ẩn action bar của Zalo) lúc mở app.
 * Trên Android, chỉ lời gọi này mới khiến zmp-sdk gán chiều cao thật của thanh trạng thái vào `--zaui-safe-area-inset-top`;
 * không gọi thì biến đó là `env(safe-area-inset-top)`, thường bằng 0 trong webview Android, và đầu trang chỉ chừa cố định
 * 28px (`--top-safe`), nên máy có thanh trạng thái cao hơn sẽ che nút "Quay lại". Ngoài Zalo lời gọi bị từ chối: bỏ qua.
 */
export function applyAppView(): void {
  try {
    configAppView({ statusBarType: "transparent", actionBar: { hide: true } }).catch(() => undefined);
  } catch {
    // Ngoài Zalo không có API này.
  }
}

/** Chỉ gọi sau khi người dùng bấm nút và đã được giải thích mục đích lấy vị trí. */
export async function zaloLocationToken(): Promise<string> {
  if (fake()?.locationToken) return fake()!.locationToken!;
  try {
    const { token } = await getLocation();
    if (!token) throw new Error();
    return token;
  } catch {
    throw new Error("Chưa lấy được vị trí. Vui lòng mở trong Zalo, cho phép chia sẻ vị trí và bật định vị trên điện thoại; hoặc chọn điểm trên bản đồ.");
  }
}

/**
 * Token vị trí cho điểm danh, hoặc null khi không lấy được (từ chối quyền, tắt định vị, ngoài Zalo). Không ném lỗi: máy chủ quyết định
 * (LOCATION_REQUIRED) và vẫn ghi lại lần quét để nhân viên gửi yêu cầu chấm công. Token dùng một lần và sống ngắn, nên gọi ngay trước khi gửi.
 */
export async function zaloLocationTokenOrNull(): Promise<string | null> {
  const f = fake();
  if (f) return f.locationToken ?? null;
  try {
    const { token } = await getLocation();
    return token || null;
  } catch {
    return null;
  }
}

/** Giữ màn hình sáng khi đang hiện mã QR điểm danh. SDK hoặc quyền không có thì bỏ qua, màn hình vẫn dùng được. */
export async function keepScreenAwake(on: boolean): Promise<void> {
  if (fake()) return;
  try {
    await keepScreen({ keepScreenOn: on });
  } catch {
    // Zalo bản cũ hoặc ngoài Zalo: không giữ sáng được.
  }
}

/**
 * Ảnh do người dùng chủ động chụp hoặc chọn, dạng Blob để tải lên server. `chooseImage` trả blob URL. Khi người dùng
 * đóng bộ chọn, SDK không báo gì và promise không bao giờ xong, nên nút gọi hàm này không được khóa lúc đang chọn.
 * Mặc định cho cả thư viện lẫn camera; quét giấy tờ chỉ truyền `["camera"]` để mở thẳng camera sau.
 */
export async function choosePhoto(sources: PhotoSource[] = ["album", "camera"]): Promise<Blob | null> {
  try {
    const path = fake()?.image ?? (await chooseImage({ count: 1, sourceType: sources, cameraType: "back" })).filePaths?.[0];
    if (!path) return null;
    return await (await fetch(path)).blob();
  } catch {
    throw new Error("Chưa lấy được ảnh. Bạn có thể thử lại hoặc nhập bằng tay.");
  }
}

/** Xem tệp PDF trong Zalo. Ngoài Zalo (bản dev giả lập) mở tab mới. */
export async function openPdf(url: string, title: string): Promise<void> {
  if (fake()) {
    window.open(url, "_blank");
    return;
  }
  try {
    await openDocument({ url, title, share: false, download: false, edit: false });
  } catch {
    throw new Error("Chưa mở được tệp PDF. Vui lòng cập nhật Zalo rồi thử lại, hoặc xem trên bản web.");
  }
}

/**
 * Mở khung chat với Zalo OA của HTX (kênh hỗ trợ và khiếu nại), người dùng tự quyết có gửi tin hay không. `openChat` chỉ chạy
 * trong Zalo trên điện thoại; ngoài Zalo thì báo cách liên hệ khác.
 */
export async function openOaChat(oaId: string, phone: string): Promise<void> {
  const failed = new Error(`Chưa mở được Zalo để nhắn tin. Mở app trong Zalo rồi thử lại, hoặc gọi HTX số ${phone}.`);
  // Ngoài Zalo, `openChat` không báo lỗi mà cũng không làm gì: báo ngay để người dùng biết cách khác.
  if (!insideZalo()) throw failed;
  try {
    await openChat({ type: "oa", id: oaId });
  } catch {
    throw failed;
  }
}

/** Gọi điện bằng trình gọi của máy, qua Zalo (không rời Mini App). Ngoài Zalo (bản dev) mở `tel:`. */
export async function callPhone(phoneNumber: string): Promise<void> {
  if (fake()) {
    window.location.href = `tel:${phoneNumber}`;
    return;
  }
  try {
    await openPhone({ phoneNumber });
  } catch {
    throw new Error(`Chưa gọi được. Bạn gọi số ${phoneNumber} bằng điện thoại nhé.`);
  }
}

const fakeSelections = new Set<(selection: CustomPaymentSelection) => void>();

/** Mở luồng thanh toán của Zalo với tham số server đã ký, trả mã đơn của Zalo. */
export async function createCheckoutOrder(params: CheckoutOrderParams): Promise<string> {
  const f = fake();
  if (f?.checkoutOrderId) {
    const orderId = f.checkoutOrderId;
    window.setTimeout(() => fakeSelections.forEach((notify) => notify({ method: JSON.parse(params.method).id, orderId })), 50);
    return orderId;
  }
  const { orderId } = await CheckoutSDK.createOrder(params);
  return orderId;
}

/** Người dùng chọn phương thức riêng trên trang thanh toán của Zalo. Trả hàm hủy đăng ký. */
export function onCustomPaymentSelected(handler: (selection: CustomPaymentSelection) => void) {
  fakeSelections.add(handler);
  const listener = (resp: CustomPaymentEvent) => {
    if (resp?.eventType === "PAY_BY_CUSTOM_METHOD" && resp.data) handler(resp.data);
  };
  events.on(EventName.OnDataCallback, listener);
  return () => {
    fakeSelections.delete(handler);
    events.off(EventName.OnDataCallback, listener);
  };
}

/**
 * Lưu ảnh (data URL base64) vào thư viện ảnh của máy, ví dụ mã QR chuyển khoản để mở bằng app ngân hàng. Quyền lưu ảnh
 * phải được Zalo duyệt (CLAUDE.md mục 5); chưa duyệt hoặc người dùng từ chối thì báo lỗi để màn hình gợi ý chụp màn hình.
 */
export async function saveImage(dataUrl: string): Promise<void> {
  if (fake()) {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = "ma-qr.png";
    link.click();
    return;
  }
  try {
    await saveImageToGallery({ imageBase64Data: dataUrl });
  } catch {
    throw new Error("Chưa lưu được ảnh vào máy. Bạn có thể chụp màn hình mã QR rồi mở bằng app ngân hàng.");
  }
}

/** App được mở lại, ví dụ từ app ngân hàng quay về. Trả hàm hủy đăng ký. */
export function onAppResumed(handler: () => void) {
  events.on(EventName.AppResumed, handler);
  return () => {
    events.off(EventName.AppResumed, handler);
  };
}

function fake(): FakeZalo | null {
  if (!import.meta.env.DEV) return null;
  return (window as unknown as FakeZaloWindow).__OMTS_FAKE_ZALO__ ?? null;
}

/** App không chạy trong Zalo nên không lấy được định danh Zalo. */
export class NotInZalo extends Error {
  constructor() {
    super("NOT_IN_ZALO");
    this.name = "NotInZalo";
  }
}

/** Access token của người dùng Zalo; từ SDK 2.35 không cần người dùng xác nhận, chỉ cho ra Zalo ID. */
export async function zaloAccessToken(): Promise<string> {
  const f = fake();
  if (f?.accessToken) return f.accessToken;
  let token: string;
  try {
    token = await getAccessToken();
  } catch {
    throw new NotInZalo();
  }
  if (!token) throw new NotInZalo();
  return token;
}

/**
 * Access token của Zalo, hoặc null khi không lấy được (người dùng từ chối quyền, Zalo lỗi tạm thời). Khác `zaloAccessToken` ở chỗ không ném lỗi, để điểm danh vẫn
 * gửi được lần quét không kèm token: máy chủ ghi lại lần quét và trả LOCATION_REQUIRED cùng yêu cầu điền sẵn. Dùng `insideZalo` để biết có thật sự ngoài Zalo không.
 */
export async function zaloAccessTokenOrNull(): Promise<string | null> {
  try {
    return await zaloAccessToken();
  } catch {
    return null;
  }
}

/** Đang chạy trong webview của Zalo (hoặc có bản giả khi dev). Cùng cách nhận biết với SDK của Zalo: chữ "zalo" trong user agent. */
export function insideZalo(): boolean {
  if (fake()) return true;
  return typeof navigator !== "undefined" && /zalo/i.test(navigator.userAgent);
}

export class PhonePermissionDeclined extends Error {
  constructor() {
    super("PHONE_DECLINED");
    this.name = "PhonePermissionDeclined";
  }
}

/**
 * Token số điện thoại: Zalo hiện hộp thoại xin phép, người dùng có thể từ chối. Token chỉ dùng được một
 * lần trong 2 phút và chỉ backend mới đổi được ra số thật (qua Open API, cần app secret).
 */
export async function zaloPhoneToken(): Promise<string> {
  const f = fake();
  if (f) {
    if (f.declinePhone || !f.phoneToken) throw new PhonePermissionDeclined();
    return f.phoneToken;
  }
  try {
    const { token } = await getPhoneNumber();
    if (!token) throw new PhonePermissionDeclined();
    return token;
  } catch (error) {
    if (error instanceof PhonePermissionDeclined) throw error;
    // Mọi lỗi khác của SDK (từ chối, chưa được Zalo duyệt quyền, ngoài Zalo) đều coi như không có số.
    throw new PhonePermissionDeclined();
  }
}

/**
 * Zalo ghi nhớ lựa chọn cấp quyền: đã từ chối chia sẻ số điện thoại thì `getPhoneNumber` báo lỗi ngay, không
 * hỏi lại. Mở màn quản lý quyền của Zalo để người dùng tự bật lại. Ngoài Zalo thì không làm gì.
 */
export async function openZaloPermissionSetting(): Promise<void> {
  if (fake()) return;
  try {
    await openPermissionSetting();
  } catch {
    // Ngoài Zalo hoặc bản Zalo quá cũ: không có màn này.
  }
}

/** Không mở được máy quét hoặc người dùng đóng nó mà không quét gì. */
export class ScanUnavailable extends Error {
  constructor(readonly insideZalo: boolean) {
    super("SCAN_UNAVAILABLE");
    this.name = "ScanUnavailable";
  }
}

/**
 * Mở máy quét QR của Zalo và trả nội dung mã. Quyền "quét QR của Zalo" phải được Zalo duyệt theo Mini App ID
 * (CLAUDE.md mục 5). Khi dev ngoài Zalo có thể đặt `window.__OMTS_FAKE_ZALO__.scan` để giả nội dung quét được.
 */
export async function scanQr(): Promise<string> {
  const f = fake();
  if (f?.scan) return f.scan;
  try {
    const { content } = await scanQRCode({});
    if (content) return content;
  } catch {
    // Đóng máy quét, chưa được cấp quyền, hoặc ngoài Zalo: phân biệt bên dưới.
  }
  throw new ScanUnavailable(await zaloAvailable());
}

/** Đang chạy bên trong Zalo (hoặc có bản giả khi dev) nên gọi được các API trên. */
export async function zaloAvailable(): Promise<boolean> {
  try {
    await zaloAccessToken();
    return true;
  } catch {
    return false;
  }
}
