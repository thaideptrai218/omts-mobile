import type { NotificationKind as Kind, NotificationParam, NotificationView as N } from "@/features/notifications/models/Notification";
import { lockStepWording } from "@/utils/errorText";
import { date, dateTime, money, num } from "@/utils/format";

/*
 * Cách hiện từng loại thông báo của backend (`NotificationTypes`). Server viết tiêu đề và nội dung bằng tiếng Anh nên
 * app không hiện chữ đó: câu tiếng Việt dựng lại từ `messageParams` (tên bè, số lồng, số kg…). Thông báo cũ chưa có
 * tham số thì hiện câu ngắn của loại. `to`: màn mở ra khi bấm; loại không có màn trên điện thoại thì hiện nội dung đầy đủ.
 */

const param = (n: N, key: string): NotificationParam => n.messageParams?.[key] ?? null;
const text = (n: N, key: string) => {
  const value = param(n, key);
  return typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
};
const amount = (n: N, key: string) => {
  const value = param(n, key);
  return typeof value === "number" ? value : null;
};
const texts = (n: N, key: string) => {
  const value = param(n, key);
  return Array.isArray(value) ? value.filter((x) => typeof x === "string" || typeof x === "number").map(String) : [];
};
const has = (n: N) => n.messageParams !== null;
const day = (n: N, key: string) => date(text(n, key));
/** " Lời nhắn: …." khi có chữ, rỗng khi không. */
const tail = (label: string, value: string) => {
  const v = value.trim();
  return v ? ` ${label}: ${v}${/[.!?…]$/.test(v) ? "" : "."}` : "";
};
const customer = (name: string) => (name === "a walk-in customer" ? "khách lẻ" : name);

/** Trang của bản ghi khi thông báo có mã bản ghi; không có thì `fallback` (null: hiện nội dung đầy đủ). */
const recordPage = (base: string, fallback: string | null) => (n: N) => (n.relatedRecordId ? `${base}/${n.relatedRecordId}` : fallback);
const page = (path: string) => () => path;
/** Màn "Công việc của tôi" của nhân viên: phân công, chấm công, yêu cầu và ca mua hàng được mời. */
const myWorkPage = page("/account/work");
/** Kế hoạch ngày làm mà thông báo nói tới, mở ở màn Hôm nay của người quản lý. */
const workPlanPage = (n: N) =>
  n.relatedRecordType === "WorkDayPlan" && n.relatedRecordId ? `/manage/work-plans?plan=${encodeURIComponent(n.relatedRecordId)}` : "/manage/work-plans";
/** Lời mời làm việc của nhân viên: màn nhận việc hoặc từ chối, lời mời của kế hoạch trong thông báo đứng đầu. */
const invitationPage = (n: N) =>
  n.relatedRecordType === "WorkDayPlan" && n.relatedRecordId ? `/account/work-invitations?plan=${encodeURIComponent(n.relatedRecordId)}` : "/account/work-invitations";
const purchaseRequestPage = (base: string) => (n: N) =>
  n.relatedRecordType === "PurchaseRequest" && n.relatedRecordId ? `${base}?open=${encodeURIComponent(n.relatedRecordId)}` : base;

const INDICATORS: Record<string, string> = { PH: "pH", SALINITY: "Độ mặn", TEMPERATURE: "Nhiệt độ" };

/** Các chỉ số nước vượt ngưỡng của MSG-WATER-03: "pH 8,72 quá cao (cho phép 7,5–8,5)". */
function waterValues(n: N) {
  const values = param(n, "values_outside");
  if (!Array.isArray(values)) return "";
  return values
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return "";
      const unit = typeof item.unit === "string" ? ` ${item.unit}` : "";
      const min = typeof item.min === "number" ? num(item.min) : null;
      const max = typeof item.max === "number" ? num(item.max) : null;
      const range = min !== null && max !== null ? `cho phép ${min}–${max}${unit}` : min !== null ? `tối thiểu ${min}${unit}` : max !== null ? `tối đa ${max}${unit}` : "chưa đặt ngưỡng";
      const name = typeof item.indicator === "string" ? INDICATORS[item.indicator] ?? item.indicator : "";
      const value = typeof item.value === "number" ? num(item.value) : "";
      return `${name} ${value}${unit} quá ${item.direction === "High" ? "cao" : "thấp"} (${range})`;
    })
    .filter(Boolean)
    .join("; ");
}

/** Công nợ khách sau giao dịch (BR-DEBT-06). */
const debtAfter = (name: string, debt: number) => (debt >= 0 ? `${name} còn nợ HTX ${money(debt)}.` : `HTX còn nợ ${name} ${money(-debt)}.`);

/** "a, b và c": nối các phần của một câu. */
const joinParts = (parts: string[]) => (parts.length <= 2 ? parts.join(" và ") : `${parts.slice(0, -1).join(", ")} và ${parts[parts.length - 1]}`);

/**
 * MSG-DEBT-03: một khoản thu, khoản trả lại, lệnh hủy, hoặc một lượt xác nhận nhiều khoản. Lượt xác nhận gồm khoản đã xác nhận, khoản hủy và khoản
 * chuyển khoản chưa gắn khách đã xử lý (`settled_*`, DEBT-02.6: gắn vào hồ sơ khách hoặc trả lại tiền). `debts` là công nợ sau lượt của từng khách
 * có khoản bị hủy hoặc được gắn vào hồ sơ, nên có thể có cả khi không hủy khoản nào.
 */
function customerPayment(n: N) {
  const who = text(n, "user_name");
  const kind = text(n, "transaction_kind");
  if (kind === "Confirmations") {
    const codes = (prefix: string) => {
      const more = amount(n, `${prefix}_more_count`) ?? 0;
      return texts(n, `${prefix}_codes`).join(", ") + (more ? ` và ${more} khoản khác` : "");
    };
    const confirmed = amount(n, "confirmed_count") ?? 0;
    const cancelled = amount(n, "cancelled_count") ?? 0;
    const settled = amount(n, "settled_count") ?? 0;
    const parts = [
      confirmed ? `xác nhận ${confirmed} khoản thu (${codes("confirmed")}), tổng ${money(amount(n, "confirmed_amount"))}` : "",
      cancelled ? `hủy ${cancelled} khoản thu (${codes("cancelled")}), tổng ${money(amount(n, "cancelled_amount"))}` : "",
      settled ? `xử lý ${settled} khoản chuyển khoản chưa gắn khách hàng (${codes("settled")}), tổng ${money(amount(n, "settled_amount"))}` : "",
    ].filter(Boolean);
    const debts = param(n, "debts");
    const named = Array.isArray(debts)
      ? debts.map((d) => (d && typeof d === "object" && !Array.isArray(d) && typeof d.customer_name === "string" && typeof d.debt_amount === "number"
        ? debtAfter(d.customer_name, d.debt_amount) : "")).filter(Boolean)
      : [];
    const moreDebts = amount(n, "debts_more_count") ?? 0;
    const debtText = named.length === 0 && moreDebts === 0
      ? (cancelled === 0 ? "Công nợ của khách không đổi." : "")
      : [...named, moreDebts ? `Công nợ của ${moreDebts} khách khác cũng đã đổi.` : ""].filter(Boolean).join(" ");
    return `${who} ${joinParts(parts)}. ${debtText}`.trim();
  }
  const paidBack = kind.startsWith("PaidBack");
  const name = text(n, "customer_name");
  const debt = amount(n, "debt_amount");
  const what = `${kind.endsWith("Cancelled") ? "đã hủy" : "đã ghi"} ${paidBack ? "khoản trả lại" : "khoản thu"} ${text(n, "payment_code")} ${money(amount(n, "amount"))}`;
  const whom = name ? `${paidBack ? "cho" : "của"} ${name}` : "không gắn hồ sơ khách hàng";
  return `${who} ${what} ${whom}.${name && debt !== null ? ` ${debtAfter(name, debt)}` : ""}`;
}

/** MSG-PURCHASE-04: tiền trả nhà cung cấp, tiền nhà cung cấp trả lại, hoặc lệnh hủy hai khoản đó. */
function supplierPayment(n: N) {
  const kind = text(n, "transaction_kind");
  const paidBack = kind.startsWith("PaidBack");
  const supplier = text(n, "supplier_name");
  const debt = amount(n, "debt_amount") ?? 0;
  const what = `${kind.endsWith("Cancelled") ? "đã hủy" : "đã ghi"} ${paidBack ? "khoản nhà cung cấp trả lại" : "khoản trả tiền"} ${text(n, "payment_code")} ${money(amount(n, "amount"))} ${paidBack ? "từ" : "cho"} ${supplier}`;
  const after = debt < 0 ? `HTX đã trả trước cho ${supplier} ${money(-debt)}.` : `HTX còn nợ ${supplier} ${money(debt)}.`;
  return `${text(n, "user_name")} ${what}. ${after}`;
}

/** MSG-FARM-01/02: giấy tờ sắp hết hạn (có số ngày còn lại) hoặc đã hết hạn. */
const expiry = (n: N, document: string) => {
  const days = amount(n, "days");
  const when = days !== null ? `hết hạn ngày ${day(n, "expiry_date")}, còn ${days} ngày` : `đã hết hạn ngày ${day(n, "expiry_date")}`;
  return `${document} ${when}. Hãy gia hạn và ghi giấy mới.`;
};

/** MSG-CYCLE-06: tổng kết vụ nuôi vừa đóng. */
function cycleClosed(n: N) {
  const lanes = texts(n, "lane_numbers");
  const early = param(n, "closed_early") === true ? ` (đóng sớm${lanes.length ? `, hàng ${lanes.join(", ")} chưa thu hoạch` : ""})` : "";
  const unit = text(n, "seed_unit");
  return `Bè ${text(n, "raft_code")} đóng vụ nuôi ngày ${day(n, "close_date")}${early}. Giống đã treo ${num(amount(n, "seed_quantity"))}${unit ? ` ${unit}` : ""}, thu khoảng ${num(amount(n, "kg_harvested"), "kg")} sau ${num(amount(n, "days"))} ngày nuôi. Mời xem bản tổng kết.`;
}

/** MSG-SALE-03: HTX nhận đơn (số lồng, ngày giao, trả sau) hoặc từ chối kèm lý do. */
function purchaseResponse(n: N) {
  const coop = text(n, "cooperative_short_name");
  const product = text(n, "product_name");
  const requested = amount(n, "requested_cages");
  if (param(n, "accepted") === true) {
    return `${coop} nhận ${num(amount(n, "accepted_cages"))} trên ${num(requested, "lồng")} ${product}, giao ngày ${day(n, "pickup_date")}${param(n, "pay_later") === true ? ", cho trả sau" : ""}.${tail("Lời nhắn", text(n, "note"))}`;
  }
  return `${coop} chưa nhận yêu cầu mua ${num(requested, "lồng")} ${product}.${tail("Lý do", text(n, "note"))}`;
}

/**
 * MSG-LABOR-23: nhân viên gửi yêu cầu (LABOR-10). `request_text` là cụm tiếng Anh server dựng sẵn ("for leave from
 * 01/10/2026 to 03/10/2026", "for a missed check-in on 01/10/2026 at 07:30") nên đọc ngày giờ trong đó rồi viết lại.
 */
function employeeRequest(n: N) {
  const raw = text(n, "request_text");
  const range = /from (\S+) to (\S+)/.exec(raw);
  const on = /on (\S+?)(?: at (\d{1,2}:\d{2}))?$/.exec(raw);
  const missed = /check-in/.test(raw) ? "giờ vào" : /check-out/.test(raw) ? "giờ ra" : "";
  const what = missed && on ? `bù ${missed} ngày ${on[1]}${on[2] ? ` lúc ${on[2]}` : ""}`
    : range ? `nghỉ phép từ ${range[1]} đến ${range[2]}`
      : on ? `nghỉ phép ngày ${on[1]}` : "mới";
  return `${text(n, "employee_name")} gửi yêu cầu ${what}.${tail("Lý do", text(n, "reason"))}`;
}

/** Câu máy chủ viết sẵn cho thông báo không có mã SRS (`MINI_APP_NOTIFICATION`, tham số `text`); thông báo cũ để câu ở `body`. */
const said = (n: N) => (text(n, "text") || n.body || "").trim();
/** Câu máy chủ viết sẵn cho kế hoạch ngày làm, với bước khóa đội gọi là "chốt người" như trên app (máy chủ còn viết "chốt lịch"). */
const planSaid = (n: N) => lockStepWording(said(n));
const planBody = (n: N) => lockStepWording(n.body ?? "");
/** Lý do người dùng gõ, có dấu chấm cuối câu. */
const stop = (value: string) => {
  const v = value.trim();
  return v && !/[.!?…]$/.test(v) ? `${v}.` : v;
};
/** Số con giống trong câu tiếng Anh của máy chủ ("12000", "1234.5"), viết kiểu Việt Nam; đọc không được thì giữ nguyên. */
const pieces = (raw: string) => {
  const value = Number(raw);
  return Number.isFinite(value) ? num(value) : raw;
};
const percent = (raw: string) => (raw === "not entered" ? "chưa nhập" : raw.replace(".", ","));

/**
 * LANE_DAMAGED, LANE_OUT_OF_SERVICE, LANE_PROGRESS_CHANGED (`LaneIncidentNotifier`): câu tiếng Anh cố định, đọc lại mã bè, số luống, lý do và
 * phần trăm để viết tiếng Việt như bản web. Câu khác mẫu thì null, app hiện câu ngắn của loại.
 */
function laneNotice(n: N): string | null {
  const s = said(n);
  let m = /^Raft (\S+), lane (\d+) is reported damaged: ([\s\S]*)\. Seeding and harvest on it are blocked until it is repaired\.$/.exec(s);
  if (m) return `Bè ${m[1]}, luống ${m[2]} được báo hư hỏng: ${stop(m[3])} Thả giống và thu hoạch trên luống bị chặn cho tới khi sửa xong.`;
  m = /^Raft (\S+), lane (\d+) is out of service: ([\s\S]*?)\.( The seed on it is recorded as lost\.)?$/.exec(s);
  if (m) return `Bè ${m[1]}, luống ${m[2]} đã ngừng sử dụng: ${stop(m[3])}${m[4] ? " Giống trên luống được ghi là mất." : ""}`;
  // Phần thay đổi không có ngoặc nên dừng ở dấu "(" đầu tiên: lý do có ngoặc vẫn đọc đúng.
  m = /^Raft (\S+), lane (\d+): ([\s\S]*?) \(([\s\S]*)\)\.$/.exec(s);
  if (!m) return null;
  const changes = [...m[3].matchAll(/(seeded|harvested) (not entered|[\d.]+%) to (not entered|[\d.]+%)/g)]
    .map((c) => `${c[1] === "seeded" ? "thả giống" : "thu hoạch"} từ ${percent(c[2])} thành ${percent(c[3])}`);
  return `Bè ${m[1]}, luống ${m[2]}: ${changes.length ? `sửa tay ${changes.join(", ")}` : "tiến độ đã được sửa tay"}. Lý do: ${stop(m[4])}`;
}

/** NURSERY_RECORDED (`NurseryNotifier`): sáu câu tiếng Anh cố định của một đợt ươm giống (bắt đầu, sửa, hủy, xong, đóng, sửa số con còn sống). */
const NURSERY_RULES: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^Nursery batch (\S+) started in zone (\S+): (\S+) pieces\.$/, (m) => `Đợt ươm ${m[1]} bắt đầu ở vùng ${m[2]}: ${pieces(m[3])} con.`],
  [/^Nursery batch (\S+) in zone (\S+) was edited: (\S+) pieces\.$/, (m) => `Đợt ươm ${m[1]} ở vùng ${m[2]} đã được sửa: ${pieces(m[3])} con.`],
  [/^Nursery batch (\S+) in zone (\S+) was cancelled: ([\s\S]*)\. The pieces are back in the stock\.$/,
    (m) => `Đợt ươm ${m[1]} ở vùng ${m[2]} đã bị hủy: ${stop(m[3])} Số con đã trả về kho.`],
  [/^Nursery batch (\S+) in zone (\S+) is done: about (\S+) of (\S+) pieces survived \(counted by eye\) and are ready to be seeded\.$/,
    (m) => `Đợt ươm ${m[1]} ở vùng ${m[2]} đã xong: còn sống khoảng ${pieces(m[3])} trên ${pieces(m[4])} con (đếm bằng mắt), sẵn sàng thả giống.`],
  [/^Nursery batch (\S+) in zone (\S+) was closed: (\S+) pieces left were written off as an estimated loss(?: \(([\s\S]*)\))?\.$/,
    (m) => `Đợt ươm ${m[1]} ở vùng ${m[2]} đã đóng: ${pieces(m[3])} con còn lại được ghi hao hụt ước tính${m[4] ? ` (${m[4]})` : ""}.`],
  [/^Nursery batch (\S+) in zone (\S+): survivors corrected from (\S+) to (\S+) pieces \(([\s\S]*)\)\.$/,
    (m) => `Đợt ươm ${m[1]} ở vùng ${m[2]}: số con còn sống sửa từ ${pieces(m[3])} thành ${pieces(m[4])} con. Lý do: ${stop(m[5])}`],
];
function nurseryNotice(n: N): string | null {
  const s = said(n);
  for (const [pattern, build] of NURSERY_RULES) {
    const m = pattern.exec(s);
    if (m) return build(m);
  }
  return null;
}

/** MSG-CLAIM-05: phiếu trả hàng bán, số kg nhập lại để bán và số kg bỏ, công nợ của khách sau phiếu. */
function salesReturn(n: N) {
  const name = customer(text(n, "customer_name"));
  return `${text(n, "user_name")} đã ghi phiếu trả ${text(n, "return_code")} của hóa đơn ${text(n, "invoice_code")} (${name}, ${money(amount(n, "return_value"))}): `
    + `${num(amount(n, "back_for_sale_kg"), "kg")} nhập lại để bán, ${num(amount(n, "discarded_kg"), "kg")} bỏ. ${debtAfter(name, amount(n, "debt_amount") ?? 0)}`;
}

/** `action_text` của MSG-SALE-18: việc làm trên hóa đơn khiến HTX nợ lại khách. */
const INVOICE_ACTIONS: Record<string, string> = { cancelled: "hủy", corrected: "hiệu chỉnh", edited: "sửa", "cut the price of": "giảm giá" };

export const KINDS: Record<string, Kind> = {
  // Kế hoạch ngày làm: máy chủ viết sẵn câu tiếng Việt cho các loại mới. Người phụ trách mở kế hoạch; nhân viên được mời mở màn
  // "Lời mời làm việc" để nhận việc hoặc từ chối (quyết định 30/11/2026). Ba loại WORK_PLAN_* của luồng cũ vẫn
  // có thể nằm trong hộp thư, bấm vào mở kế hoạch tương ứng.
  WORK_DAY_PLAN_STAFFING: { title: "Kế hoạch ngày làm", body: (n) => planBody(n) || `Kế hoạch ${n.relatedRecordCode ?? ""} có thay đổi về số người. Bấm để xem.`, icon: "zi-calendar", tone: "warning", to: workPlanPage },
  WORK_DAY_PLAN_INVITED: { title: "Mời làm việc", body: (n) => planBody(n) || `Bạn được mời vào kế hoạch ${n.relatedRecordCode ?? "ngày làm"}. Bấm để nhận việc hoặc từ chối.`, icon: "zi-calendar", tone: "warning", to: invitationPage },
  // Lời mời không thành công (kế hoạch đủ người hoặc đã chốt) và kế hoạch đổi, hủy, chốt, mở lại, gỡ người: nhân viên cũng mở màn lời mời, nơi
  // thẻ nói đúng lý do và kế hoạch hiện ra nếu còn trong danh sách.
  WORK_DAY_PLAN_UNSUCCESSFUL: { title: "Lời mời không thành công", body: (n) => planBody(n) || `Lời mời vào kế hoạch ${n.relatedRecordCode ?? "ngày làm"} không thành công. Bấm để xem lý do.`, icon: "zi-calendar", tone: "neutral", to: invitationPage },
  WORK_DAY_PLAN_CHANGED: { title: "Lịch làm việc thay đổi", body: (n) => planBody(n) || `Kế hoạch ${n.relatedRecordCode ?? "ngày làm"} của bạn có thay đổi (đổi giờ, nơi làm, đã chốt người, bỏ chốt người hoặc đã hủy). Bấm để xem.`, icon: "zi-calendar", tone: "warning", to: invitationPage },
  // Kế hoạch được người khác chốt: người phụ trách nhận lệnh làm việc (việc, nơi, ngày giờ, đội, tới nơi thì mở điểm danh).
  WORK_DAY_PLAN_ORDER: { title: "Lệnh làm việc", body: (n) => planSaid(n) || `Bạn phụ trách kế hoạch ${n.relatedRecordCode ?? "ngày làm"}. Tới nơi thì bấm “Bắt đầu ngày làm” để mở mã vào ca.`, icon: "zi-calendar", tone: "warning", to: workPlanPage },
  WORK_PLAN_REQUESTED: { title: "Kế hoạch ngày làm", body: () => "Có kế hoạch ngày làm giao cho bạn phụ trách. Bấm để xem kế hoạch và người tham gia.", icon: "zi-calendar", tone: "neutral", to: workPlanPage },
  WORK_PLAN_RESPONDED: { title: "Kế hoạch ngày làm", body: () => "Kế hoạch ngày làm có cập nhật. Bấm để xem kế hoạch.", icon: "zi-calendar", tone: "neutral", to: workPlanPage },
  WORK_PLAN_STAFF_RESPONDED: { title: "Kế hoạch ngày làm", body: () => "Nhân viên đã phản hồi ca thuộc kế hoạch bạn phụ trách. Bấm để xem kế hoạch.", icon: "zi-user-check", tone: "neutral", to: workPlanPage },
  TRADER_ACCESS_REQUESTED: { title: "Thương lái xin tài khoản", body: () => "Có yêu cầu tài khoản thương lái mới từ Zalo. Bấm để xem và duyệt.", icon: "zi-user-check", tone: "warning", to: page("/account/trader-requests") },
  TRADER_ACCESS_APPROVED: { title: "Tài khoản đã được duyệt", body: () => "HTX đã duyệt tài khoản thương lái của bạn. Bạn đã dùng được các chức năng của thương lái.", icon: "zi-check-circle", tone: "success" },
  // Câu tiếng Việt của máy chủ (tên và số điện thoại đã che): nhân viên liên kết Zalo bằng số trong hồ sơ nên có tài khoản; mở hồ sơ để Chủ HTX kiểm tra.
  EMPLOYEE_ACCOUNT_CREATED_VIA_ZALO: {
    title: "Nhân viên có tài khoản qua Zalo",
    body: (n) => said(n) || "Một nhân viên vừa liên kết Zalo và được tạo tài khoản. Bấm để xem hồ sơ.",
    icon: "zi-user-check",
    tone: "neutral",
    to: recordPage("/manage/employees", "/manage/employees"),
  },
  // Zalo từ chối mã truy cập của OA nên tin ZNS (lời mời làm việc) chưa tới điện thoại nhân viên; cập nhật mã trên bản web.
  ZALO_ZNS_AUTH_FAILED: {
    title: "Zalo chưa gửi được tin nhắn",
    body: (n) => said(n) || "Zalo từ chối tài khoản OA nên chưa gửi được tin ZNS. Hãy cập nhật mã truy cập của OA trên bản web.",
    icon: "zi-warning",
    tone: "danger",
  },
  WATER_ALERT: {
    title: "Cảnh báo chất lượng nước",
    body: (n) => has(n)
      ? `${param(n, "corrected") === true ? "Số đo đã sửa: " : ""}vùng ${text(n, "zone_name")}, bè ${text(n, "raft_code")}, đo lúc ${dateTime(text(n, "measurement_time"))}. ${waterValues(n)}. Hãy kiểm tra nước ngay.`
      : "Chỉ số nước tại vùng nuôi vượt ngưỡng đã đặt. Vui lòng kiểm tra ngay.",
    icon: "zi-warning",
    tone: "danger",
    // Chưa mở màn chi tiết số đo: màn đó còn đọc hợp đồng cũ của backend (thiếu `versions`) nên đang trắng.
    to: page("/manage/water"),
  },
  WATER_ALERT_WITHDRAWN: {
    title: "Đã gỡ cảnh báo nước",
    body: (n) => has(n)
      ? `Cảnh báo nước của vùng ${text(n, "zone_name")} (đo lúc ${dateTime(text(n, "measurement_time"))}) đã được gỡ: ${text(n, "user_name")} ${text(n, "corrected_or_voided") === "voided" ? "đã hủy" : "đã sửa"} số đo.${tail("Lý do", text(n, "reason"))}`
      : "Một cảnh báo nước đã được gỡ vì số đo được sửa hoặc hủy.",
    icon: "zi-check-circle",
    tone: "success",
    to: page("/manage/water"),
  },
  WATER_MEASUREMENT_OVERDUE: {
    title: "Quá hạn đo nước",
    body: (n) => has(n)
      ? `Vùng ${text(n, "zone_name")} chưa có số đo nước nào từ ngày ${day(n, "last_date")}. Hãy đo nước và ghi số đo vào app.`
      : `Vùng ${n.relatedRecordCode ?? ""} đã hơn 1 tháng chưa có số đo nước được xác nhận. Vui lòng đo và ghi nhận.`,
    icon: "zi-clock-1",
    tone: "warning",
    to: (n) => (n.relatedRecordId ? `/manage/water?zone=${encodeURIComponent(n.relatedRecordId)}` : "/manage/water"),
  },
  ZONE_LICENSE_EXPIRY: {
    title: "Giấy phép vùng nuôi sắp hết hạn",
    body: (n) => {
      if (!has(n)) return "Có giấy phép vùng nuôi sắp hết hạn hoặc đã hết hạn. Vui lòng gia hạn.";
      const zones = texts(n, "zone_codes").join(", ");
      return expiry(n, `Giấy phép số ${text(n, "document_number")}${zones ? ` của vùng ${zones}` : ""}`);
    },
    icon: "zi-calendar",
    tone: "warning",
    to: recordPage("/manage/licenses", "/manage/zones"),
  },
  COOPERATIVE_CERTIFICATION_EXPIRY: {
    title: "Chứng nhận của HTX sắp hết hạn",
    body: (n) => has(n)
      ? expiry(n, `Chứng nhận ${text(n, "certification_name")}${text(n, "certification_number") ? ` số ${text(n, "certification_number")}` : ""}`)
      : "Có chứng nhận của HTX sắp hết hạn hoặc đã hết hạn. Vui lòng gia hạn.",
    icon: "zi-calendar",
    tone: "warning",
    to: page("/manage/cooperative"),
  },
  WORK_ASSIGNMENT: { title: "Cập nhật phân công", body: () => "Công việc của bạn vừa được cập nhật. Bấm để xem phân công mới nhất.", icon: "zi-list-1", tone: "neutral", to: myWorkPage },
  PURCHASE_SHIFT_INVITED: { title: "Mời xác nhận ca làm", body: (n) => `Người phụ trách mời bạn tham gia ca cho ${n.relatedRecordCode ?? "đơn hàng"}. Bấm để đồng ý hoặc từ chối.`, icon: "zi-calendar", tone: "warning", to: myWorkPage },
  PURCHASE_SHIFT_ASSIGNED: { title: "Được phân ca làm", body: (n) => said(n) || `Bạn được phân ca cho ${n.relatedRecordCode ?? "đơn hàng"}. Bấm để xem.`, icon: "zi-calendar", tone: "neutral", to: myWorkPage },
  PURCHASE_SHIFT_RESPONDED: { title: "Nhân viên phản hồi ca", body: (n) => `Có phản hồi ca cho ${n.relatedRecordCode ?? "đơn hàng"}. Kiểm tra số người đồng ý trước khi nhận đơn.`, icon: "zi-user-check", tone: "neutral", to: purchaseRequestPage("/manage/purchase-requests") },
  PURCHASE_SHIFT_CLOSED: { title: "Ca làm đã đóng", body: (n) => `${n.relatedRecordCode ?? "Đơn hàng"} đã hủy hoặc bị từ chối. Ca này không còn giữ lịch làm việc.`, icon: "zi-recall", tone: "warning", to: myWorkPage },
  PURCHASE_SHIFT_CONFIRMED: { title: "HTX đã nhận đơn", body: (n) => `Chủ HTX đã nhận ${n.relatedRecordCode ?? "đơn hàng"}. Bấm để xem trạng thái ca của bạn.`, icon: "zi-check-circle", tone: "success", to: myWorkPage },
  EMPLOYEE_LEAVE_REQUESTED: { title: "Yêu cầu nghỉ phép", body: () => "Có nhân viên gửi yêu cầu nghỉ phép. Bấm để xem và phản hồi.", icon: "zi-calendar", tone: "warning", to: page("/manage/leave-requests") },
  EMPLOYEE_LEAVE_REVIEWED: { title: "Phản hồi nghỉ phép", body: () => "Chủ HTX đã phản hồi yêu cầu nghỉ phép của bạn. Bấm để xem kết quả.", icon: "zi-user-check", tone: "neutral", to: myWorkPage },
  // OMTS-132: chỉ gửi Chủ HTX, mở màn duyệt yêu cầu (LABOR-05.1).
  EMPLOYEE_REQUEST_NEW: {
    title: "Yêu cầu của nhân viên",
    body: (n) => has(n) ? employeeRequest(n) : "Có nhân viên gửi yêu cầu nghỉ phép hoặc bù giờ chấm công. Bấm để xem và duyệt.",
    icon: "zi-calendar",
    tone: "warning",
    to: page("/manage/leave-requests"),
  },
  PAYROLL_SENT_BACK: { title: "Bảng lương bị trả lại", body: () => "Bảng lương được gửi lại để chỉnh sửa.", icon: "zi-note", tone: "warning" },
  STAFF_ACCOUNT_LOCK_REMINDER: {
    title: "Nhắc khóa tài khoản nhân viên",
    body: (n) => has(n)
      ? `${text(n, "employee_name")} không còn làm cho HTX sau ngày ${day(n, "last_working_day")}. Tài khoản ${text(n, "username")} dùng cùng số điện thoại: hãy khóa nếu không còn cần.`
      : "Có nhân viên đã nghỉ việc. Hãy khóa tài khoản của người đó nếu không còn cần.",
    icon: "zi-user-check",
    tone: "warning",
    to: recordPage("/manage/accounts", "/manage/accounts"),
  },
  NEW_ORDER: { title: "Yêu cầu mua mới", body: (n) => `Có yêu cầu mua ${n.relatedRecordCode ?? ""} cần phản hồi. Bấm để xác nhận số lồng và ngày nhận.`, icon: "zi-poll", tone: "warning", to: purchaseRequestPage("/manage/purchase-requests") },
  PURCHASE_REQUEST_NEW: {
    title: "Yêu cầu mua mới",
    body: (n) => has(n)
      ? `${customer(text(n, "customer_name"))} đặt mua ${num(amount(n, "requested_cages"), "lồng")} ${text(n, "product_name")}, nhận ngày ${day(n, "pickup_date")}.${tail("Lời nhắn", text(n, "note"))} Nhờ Quản lý vùng kiểm tra hàu rồi phản hồi.`
      : "Có yêu cầu mua mới cần phản hồi. Bấm để xem.",
    icon: "zi-poll",
    tone: "warning",
    to: purchaseRequestPage("/manage/purchase-requests"),
  },
  PURCHASE_REQUEST_CANCELLED: {
    title: "Thương lái hủy yêu cầu mua",
    body: (n) => has(n)
      ? `${customer(text(n, "customer_name"))} đã hủy yêu cầu mua ${num(amount(n, "requested_cages"), "lồng")} ${text(n, "product_name")} gửi ngày ${day(n, "request_date")}.${tail("Lý do", text(n, "reason"))}`
      : `Thương lái đã hủy ${n.relatedRecordCode ?? "một yêu cầu mua"}. Bấm để xem chi tiết.`,
    icon: "zi-recall",
    tone: "warning",
    to: purchaseRequestPage("/manage/purchase-requests"),
  },
  PURCHASE_REQUEST_RESPONSE: {
    title: "HTX phản hồi yêu cầu mua",
    body: (n) => (has(n) ? purchaseResponse(n) : "HTX đã phản hồi yêu cầu mua của bạn. Bấm để xem."),
    icon: "zi-note",
    tone: "neutral",
    to: purchaseRequestPage("/account/purchases"),
  },
  // MSG-SALE-27 (quyết định 29/11/2026): HTX đề xuất số lồng, giá mỗi kg hoặc ngày khác; thương lái mở yêu cầu để đồng ý, gửi lại điều chỉnh hoặc từ chối.
  PURCHASE_REQUEST_PROPOSAL: {
    title: "HTX đề xuất điều chỉnh",
    body: (n) => has(n)
      ? `${text(n, "cooperative_short_name")} đề xuất ${num(amount(n, "proposed_cages"), "lồng")} ${text(n, "product_name")}, ${money(amount(n, "proposed_price_per_kg"))} mỗi kg (bạn đặt ${num(amount(n, "requested_cages"), "lồng")}). Bấm để đồng ý, gửi lại điều chỉnh hoặc từ chối.${tail("Lời nhắn", text(n, "note"))}`
      : "HTX đề xuất điều chỉnh cho yêu cầu mua của bạn. Bấm để đồng ý, gửi lại điều chỉnh hoặc từ chối.",
    icon: "zi-note",
    tone: "warning",
    to: purchaseRequestPage("/account/purchases"),
  },
  // MSG-SALE-28 / MSG-SALE-29: thương lái đồng ý thì Chủ HTX nhận đơn khi kế hoạch thu hoạch đủ người; từ chối thì yêu cầu đã hủy.
  PURCHASE_REQUEST_PROPOSAL_ANSWERED: {
    title: "Thương lái trả lời đề xuất",
    body: (n) => !has(n) ? `Thương lái đã trả lời đề xuất cho ${n.relatedRecordCode ?? "yêu cầu mua"}.`
      : param(n, "agreed") === true
        ? `${text(n, "customer_name")} đồng ý ${num(amount(n, "proposed_cages"), "lồng")}, ${money(amount(n, "proposed_price_per_kg"))} mỗi kg. Kế hoạch thu hoạch đủ người thì nhận đơn.`
        : `${text(n, "customer_name")} từ chối đề xuất, yêu cầu mua đã hủy.${tail("Lý do", text(n, "reason"))}`,
    icon: "zi-user-check",
    tone: "neutral",
    to: purchaseRequestPage("/manage/purchase-requests"),
  },
  // MSG-SALE-30 (quyết định 29/11/2026): thương lái gửi lại điều chỉnh; điều kiện đó đã là điều kiện của yêu cầu, Chủ HTX trả lời lại.
  PURCHASE_REQUEST_COUNTERED: {
    title: "Thương lái gửi lại điều chỉnh",
    body: (n) => has(n)
      ? `${text(n, "customer_name")} gửi lại cho ${text(n, "request_code")}: ${num(amount(n, "cages"), "lồng")}, ${money(amount(n, "price_per_kg"))} mỗi kg, nhận ${day(n, "pickup_date")}. Bấm để nhận đơn, điều chỉnh tiếp hoặc từ chối.${tail("Lời nhắn", text(n, "note"))}`
      : `Thương lái đã gửi lại điều chỉnh cho ${n.relatedRecordCode ?? "yêu cầu mua"}.`,
    icon: "zi-note",
    tone: "warning",
    to: purchaseRequestPage("/manage/purchase-requests"),
  },
  PURCHASE_REQUEST_RESPONDED: { title: "HTX phản hồi yêu cầu mua", body: (n) => `HTX đã phản hồi ${n.relatedRecordCode ?? ""}. Bấm để xem số lồng và ngày nhận được xác nhận.`, icon: "zi-note", tone: "neutral", to: purchaseRequestPage("/account/purchases") },
  CYCLE_SEEDING_COMPLETED: {
    title: "Đã thả giống xong",
    body: (n) => has(n)
      ? `Bè ${text(n, "raft_code")} đã thả giống xong: ${num(amount(n, "seeded_count"))} trên ${num(amount(n, "lane_count"))} hàng có giống. Mời xem lại các lần thả giống.`
      : `Bè ${n.relatedRecordCode ?? ""} đã thả giống xong. Mời xem lại các lần thả giống.`,
    icon: "zi-check-circle",
    tone: "neutral",
  },
  CULTIVATION_LOG_RECORDED: {
    title: "Nhật ký chăm sóc mới",
    body: (n) => has(n)
      ? `Bè ${text(n, "raft_code")} có nhật ký chăm sóc cho lần ra bè ngày ${day(n, "visit_date")}. Mời xem lại.`
      : `Bè ${n.relatedRecordCode ?? ""} có nhật ký chăm sóc mới. Mời xem lại.`,
    icon: "zi-note",
    tone: "neutral",
  },
  HARVEST_PLAN_ASSIGNED: {
    title: "Kế hoạch thu hoạch mới",
    body: (n) => `Bạn được giao kế hoạch thu hoạch ${n.relatedRecordCode ?? ""}. Bấm để nhận kế hoạch rồi ghi nhận thu từng bè.`,
    icon: "zi-calendar",
    tone: "warning",
    to: recordPage("/manage/harvest-plans", "/manage/harvest-plans"),
  },
  HARVEST_PLAN_HANDED_OVER: {
    title: "Kế hoạch thu hoạch đã bàn giao",
    body: (n) => `Quản lý vùng đã bàn giao kế hoạch ${n.relatedRecordCode ?? ""}. Bấm để kiểm tra và hoàn thành kế hoạch.`,
    icon: "zi-check-circle",
    tone: "warning",
    to: recordPage("/manage/harvest-plans", "/manage/harvest-plans"),
  },
  HARVEST_PLAN_LANES_SKIPPED: {
    title: "Có luống không thu",
    body: (n) => `Một số luống trong kế hoạch ${n.relatedRecordCode ?? ""} được báo không thu. Bấm để xem lý do.`,
    icon: "zi-warning",
    tone: "warning",
    to: recordPage("/manage/harvest-plans", "/manage/harvest-plans"),
  },
  HARVEST_LOT_RECORDED: {
    title: "Có lô thu hoạch mới",
    body: (n) => has(n)
      ? `Bè ${text(n, "raft_code")} thu hoạch ngày ${day(n, "harvest_date")}, ghi thành lô ${text(n, "lot_code")} (${num(amount(n, "cage_count"), "lồng")}, khoảng ${num(amount(n, "estimated_kg"), "kg")}).`
      : `Có lô thu hoạch mới ${n.relatedRecordCode ?? ""}.`,
    icon: "zi-check-circle",
    tone: "success",
    to: page("/manage/weighings"),
  },
  // Số cân gửi qua lại giữa HTX và thương lái (chốt 02/12/2026): server gửi sẵn cả câu tiếng Việt trong `text`, không thêm mã MSG mới. `relatedRecordId` của thông báo gửi thương lái
  // (gửi số cân, chốt, mở lại) là id phiếu cân; của báo lồng sai và đồng ý (gửi Chủ HTX) là id lô, mở danh sách phiếu của lô. `relatedRecordType` đều là HarvestLot và
  // `relatedRecordCode` đều là mã lô, nên chỉ phân biệt được theo loại thông báo.
  HARVEST_WEIGHING_SENT: {
    title: "HTX gửi số cân",
    body: (n) => text(n, "text") || `HTX đã gửi số cân lô ${n.relatedRecordCode ?? ""}. Mời bạn đối chiếu từng lồng rồi đồng ý.`,
    icon: "zi-note",
    tone: "warning",
    to: recordPage("/account/weighings", "/account/weighings"),
  },
  HARVEST_WEIGHING_DISPUTED: {
    title: "Thương lái báo lồng cân sai",
    body: (n) => text(n, "text") || `Thương lái báo lồng cân sai ở lô ${n.relatedRecordCode ?? ""}. Mời HTX cân lại hoặc giữ số kèm lý do.`,
    icon: "zi-warning",
    tone: "warning",
    to: recordPage("/manage/weighings", "/manage/weighings"),
  },
  HARVEST_WEIGHING_AGREED: {
    title: "Thương lái đồng ý số cân",
    body: (n) => text(n, "text") || `Thương lái đã đồng ý số cân lô ${n.relatedRecordCode ?? ""}. Mời bạn chốt phiếu cân.`,
    icon: "zi-check-circle",
    tone: "success",
    to: recordPage("/manage/weighings", "/manage/weighings"),
  },
  // Chốt và mở lại phiếu cân (chốt 03/12/2026): gửi thương lái, câu của máy chủ kèm lý do nếu chốt hộ hoặc mở lại; mở đúng phiếu của thương lái.
  HARVEST_WEIGHING_CLOSED: {
    title: "HTX chốt phiếu cân",
    body: (n) => text(n, "text") || `HTX đã chốt phiếu cân lô ${n.relatedRecordCode ?? ""}. Bấm để xem.`,
    icon: "zi-check-circle",
    tone: "success",
    to: recordPage("/account/weighings", "/account/weighings"),
  },
  HARVEST_WEIGHING_REOPENED: {
    title: "HTX mở lại phiếu cân",
    body: (n) => text(n, "text") || `HTX đã mở lại phiếu cân lô ${n.relatedRecordCode ?? ""}. Mời bạn đối chiếu và đồng ý lại.`,
    icon: "zi-warning",
    tone: "warning",
    to: recordPage("/account/weighings", "/account/weighings"),
  },
  HARVEST_LOT_AUTO_CLOSE_WARNING: {
    title: "Lô hàu sắp tự đóng",
    body: (n) => has(n)
      ? `Lô ${text(n, "lot_code")} (bè ${text(n, "raft_code")}) sẽ tự đóng vào đầu ngày ${day(n, "close_date")}. Hãy bán trước ngày đó hoặc tự đóng lô.`
      : `Lô ${n.relatedRecordCode ?? ""} sắp tự đóng. Hãy bán trước hoặc tự đóng lô.`,
    icon: "zi-clock-1",
    tone: "warning",
  },
  CYCLE_CLOSE_REMINDER: {
    title: "Nhắc đóng vụ nuôi",
    body: (n) => `Bè ${has(n) ? text(n, "raft_code") : n.relatedRecordCode ?? ""}: mọi hàng đã thả giống đều đã thu hoạch. Hãy đóng vụ nuôi của bè.`,
    icon: "zi-clock-1",
    tone: "warning",
  },
  CYCLE_CLOSED: {
    title: "Đã đóng vụ nuôi",
    body: (n) => (has(n) ? cycleClosed(n) : `Bè ${n.relatedRecordCode ?? ""} đã đóng vụ nuôi. Mời xem bản tổng kết.`),
    icon: "zi-check-circle",
    tone: "neutral",
  },
  // Sự cố luống và tiến độ sửa tay (chỉ Chủ HTX, trừ khi chính Chủ HTX làm): mở bè của luống.
  LANE_DAMAGED: {
    title: "Luống bị hư hỏng",
    body: (n) => laneNotice(n) ?? "Một luống được báo hư hỏng. Thả giống và thu hoạch trên luống bị chặn cho tới khi sửa xong.",
    icon: "zi-warning",
    tone: "warning",
    to: recordPage("/manage/rafts", null),
  },
  LANE_OUT_OF_SERVICE: {
    title: "Luống ngừng sử dụng",
    body: (n) => laneNotice(n) ?? "Một luống đã ngừng sử dụng.",
    icon: "zi-warning",
    tone: "warning",
    to: recordPage("/manage/rafts", null),
  },
  LANE_PROGRESS_CHANGED: {
    title: "Đã sửa tiến độ luống",
    body: (n) => laneNotice(n) ?? "Phần trăm thả giống hoặc thu hoạch của một luống vừa được sửa tay.",
    icon: "zi-note",
    tone: "neutral",
    to: recordPage("/manage/rafts", null),
  },
  // Ươm giống chỉ làm trên bản web nên không mở màn nào, hiện nội dung đầy đủ.
  NURSERY_RECORDED: {
    title: "Cập nhật ươm giống",
    body: (n) => nurseryNotice(n) ?? `Đợt ươm ${n.relatedRecordCode ?? "giống"} vừa được cập nhật.`,
    icon: "zi-note",
    tone: "neutral",
  },
  PURCHASE_RECEIPT_COMPLETED: {
    title: "Phiếu mua hàng mới",
    body: (n) => has(n)
      ? `${text(n, "user_name")} đã hoàn tất phiếu mua ${text(n, "receipt_code")} của ${text(n, "supplier_name")}: ${num(amount(n, "line_count"), "dòng hàng")}, ${money(amount(n, "total_amount"))}.`
      : `Có phiếu mua hàng mới ${n.relatedRecordCode ?? ""}.`,
    icon: "zi-list-1",
    tone: "neutral",
    to: recordPage("/manage/purchases", "/manage/purchases"),
  },
  PURCHASE_RECEIPT_CANCELLED_ADVANCE: {
    title: "HTX đang trả trước cho nhà cung cấp",
    body: (n) => has(n)
      ? `${text(n, "user_name")} đã hủy phiếu mua ${text(n, "receipt_code")} của ${text(n, "supplier_name")}. HTX đang trả trước cho ${text(n, "supplier_name")} ${money(amount(n, "advance_amount"))}.`
      : `Phiếu mua ${n.relatedRecordCode ?? ""} đã hủy, HTX đang trả trước cho nhà cung cấp.`,
    icon: "zi-warning",
    tone: "warning",
    to: recordPage("/manage/purchases", "/manage/purchases"),
  },
  SUPPLIER_TRANSACTION: {
    title: "Tiền trả nhà cung cấp",
    body: (n) => (has(n) ? supplierPayment(n) : `Có giao dịch tiền với nhà cung cấp ${n.relatedRecordCode ?? ""}.`),
    icon: "zi-note",
    tone: "neutral",
    to: page("/manage/supplier-payments"),
  },
  // MSG-PURCHASE-11: tin nhắn thanh toán nhà cung cấp trong ngày đã tới ngưỡng báo của ngân sách (một lần mỗi ngày).
  SUPPLIER_SMS_BUDGET: {
    title: "Sắp hết tin nhắn thanh toán trong ngày",
    body: (n) => has(n)
      ? `Hôm nay đã gửi ${num(amount(n, "sent_count"))} trên ${num(amount(n, "daily_budget"))} tin nhắn thanh toán nhà cung cấp (${num(amount(n, "percent"))}% ngân sách trong ngày).`
      : "Tin nhắn thanh toán nhà cung cấp hôm nay đã dùng gần hết ngân sách trong ngày.",
    icon: "zi-warning",
    tone: "warning",
  },
  SALE_COMPLETED: {
    title: "Có hóa đơn bán mới",
    body: (n) => has(n)
      ? `${text(n, "user_name")} bán ${num(amount(n, "total_kg"), "kg")} cho ${customer(text(n, "customer_name"))}, ${money(amount(n, "total_amount"))} (hóa đơn ${text(n, "invoice_code")}, ${text(n, "payment_term") === "Pay later" ? "trả sau" : "trả ngay"}).${text(n, "price_text") ? " Có giá do Chủ HTX quyết định hoặc có giảm giá." : ""}`
      : `Có hóa đơn bán mới ${n.relatedRecordCode ?? ""}.`,
    icon: "zi-poll",
    tone: "success",
    to: recordPage("/manage/invoices", null),
  },
  CUSTOMER_PAYMENT_TRANSACTION: {
    title: "Tiền của khách hàng",
    body: (n) => (has(n) ? customerPayment(n) : `Có giao dịch tiền của khách hàng ${n.relatedRecordCode ?? ""}.`),
    icon: "zi-note",
    tone: "neutral",
    // Một phiếu thu có mã phiếu; xác nhận nhiều khoản cùng lúc thì không có mã, hiện nội dung đầy đủ.
    to: recordPage("/manage/customer-payments", null),
  },
  // MSG-SALE-24 (quyết định 17/11/2026): người bán và Chủ HTX, để tiền mặt hay hàng đã đưa kèm đơn không bị quên. Không có bản ghi để mở.
  PENDING_SALE_STOPPED: {
    title: "Đơn bán bị dừng cuối ngày",
    body: (n) => {
      if (!has(n)) return "Một đơn bán đã bị dừng cuối ngày vì tiền chuyển khoản chưa về.";
      const cash = amount(n, "cash_amount") ?? 0;
      return `Đơn bán ${text(n, "invoice_code")} (${money(amount(n, "total_amount"))}) đã bị dừng cuối ngày vì tiền chuyển khoản chưa về.${cash > 0 ? ` Tiền mặt ${money(cash)} đã được ghi cùng đơn.` : ""}`;
    },
    icon: "zi-warning",
    tone: "warning",
  },
  // Gửi Chủ HTX và Kế toán: MSG-SALE-18 khi hóa đơn bị hủy, hiệu chỉnh, sửa hay giảm giá; MSG-CLAIM-05 khi phiếu trả hàng làm HTX nợ lại khách.
  CUSTOMER_MONEY_OWED_BACK: {
    title: "HTX cần trả lại tiền cho khách",
    body: (n) => {
      if (!has(n)) return "Sau một thay đổi, HTX đang nợ một khách hàng. Hãy trả lại tiền cho khách.";
      if (n.messageCode === "MSG-CLAIM-05") return `${salesReturn(n)} Hãy trả lại tiền cho khách.`;
      const name = customer(text(n, "customer_name"));
      return `${text(n, "user_name")} đã ${INVOICE_ACTIONS[text(n, "action_text")] ?? "thay đổi"} hóa đơn ${text(n, "invoice_code")} của ${name}. HTX đang nợ ${name} ${money(amount(n, "owed_back_amount"))}. Hãy trả lại tiền cho khách.`;
    },
    icon: "zi-warning",
    tone: "warning",
    to: page("/manage/customer-payments/pay-back"),
  },
  // MSG-CLAIM-05: phiếu trả hàng bán, chỉ gửi Chủ HTX; mở hóa đơn của phiếu.
  SALES_RETURN_RECORDED: {
    title: "Có phiếu trả hàng bán",
    body: (n) => (has(n) ? salesReturn(n) : `Có phiếu trả hàng bán mới của hóa đơn ${n.relatedRecordCode ?? ""}.`),
    icon: "zi-recall",
    tone: "neutral",
    to: recordPage("/manage/invoices", null),
  },
  // MSG-CLAIM-01: thương lái gửi khiếu nại, báo Chủ HTX.
  QUALITY_CLAIM_NEW: {
    title: "Khiếu nại mới",
    body: (n) => has(n)
      ? `${customer(text(n, "customer_name"))} báo hàng của hóa đơn ${text(n, "invoice_code")} có vấn đề: ${text(n, "description_start")}. Nhờ Quản lý vùng kiểm tra rồi trả lời.`
      : `Có khiếu nại mới ${n.relatedRecordCode ?? ""}.`,
    icon: "zi-warning-circle",
    tone: "warning",
    to: recordPage("/manage/quality-claims", "/manage/quality-claims"),
  },
  // MSG-CLAIM-02: HTX trả lời khiếu nại, báo thương lái (BR-CLAIM-02).
  QUALITY_CLAIM_RESPONSE: {
    title: "HTX trả lời khiếu nại",
    body: (n) => {
      if (!has(n)) return "HTX đã trả lời khiếu nại của bạn. Bấm để xem.";
      const head = `${text(n, "cooperative_short_name")}: khiếu nại về hóa đơn ${text(n, "invoice_code")}`;
      const call = ` Vui lòng gọi ${text(n, "cooperative_phone") || "HTX"}.`;
      const cut = amount(n, "offer_amount");
      const offer = text(n, "offer") === "ReturnAllGoods" ? "trả lại toàn bộ hàng" : cut ? `giảm giá ${money(cut)} cho cả hóa đơn` : "giảm giá cả hóa đơn";
      // BF-05.1: không có gợi ý thì thương lái tự chọn trả hàng hay đề nghị giảm giá.
      const what = text(n, "offer") ? `HTX gợi ý ${offer}` : "bạn chọn trả lại hàng hoặc đề nghị giảm giá";
      return text(n, "result") === "Accepted"
        ? `${head} được chấp nhận, ${what}.${tail("Lời nhắn", text(n, "note"))} Bấm để trả lời.${call}`
        : `${head} không được chấp nhận.${tail("Lý do", text(n, "note"))}${call}`;
    },
    icon: "zi-warning-circle",
    tone: "neutral",
    to: recordPage("/account/claims", "/account/claims"),
  },
  // MSG-CLAIM-07 (BF-05.1): thương lái chọn trả hàng, đề nghị giảm giá, đồng ý gợi ý hoặc không đồng ý; báo Chủ HTX.
  QUALITY_CLAIM_TRADER_ANSWER: {
    title: "Thương lái trả lời khiếu nại",
    body: (n) => {
      if (!has(n)) return `Thương lái đã trả lời khiếu nại ${n.relatedRecordCode ?? ""}. Bấm để xem.`;
      const cut = amount(n, "offer_amount");
      const step = text(n, "step");
      const what = step === "ChoseReturn" ? "chọn trả lại toàn bộ hàng"
        : step === "ProposedPriceCut" ? `đề nghị giảm ${cut ? money(cut) : "giá"} cho cả hóa đơn`
          : step === "AcceptedOffer" ? (text(n, "offer") === "ReturnAllGoods" ? "đồng ý trả lại toàn bộ hàng" : `đồng ý giảm ${cut ? money(cut) : "giá"}`)
            : "không đồng ý mức giảm, chọn trả lại toàn bộ hàng";
      return `${customer(text(n, "customer_name"))} ${what} (khiếu nại ${text(n, "claim_code")}, hóa đơn ${text(n, "invoice_code")}).${tail("Lời nhắn", text(n, "note"))}`;
    },
    icon: "zi-warning-circle",
    tone: "warning",
    to: recordPage("/manage/quality-claims", "/manage/quality-claims"),
  },
  // MSG-CLAIM-08 (BF-05.1): HTX đồng ý mức giảm, hoặc đề nghị mức khác, gợi ý trả hàng, hay mời thương lái chọn lại; báo thương lái.
  QUALITY_CLAIM_COOPERATIVE_ANSWER: {
    title: "HTX trả lời mức giảm giá",
    body: (n) => {
      if (!has(n)) return "HTX đã trả lời đề nghị giảm giá của bạn. Bấm để xem.";
      const cut = amount(n, "offer_amount");
      const offer = text(n, "offer");
      const what = text(n, "step") === "ApprovedPriceCut" ? `đồng ý giảm ${cut ? money(cut) : "giá"} cho cả hóa đơn`
        : offer === "PriceCutWholeInvoice" ? `đề nghị lại: giảm ${cut ? money(cut) : "giá"} cho cả hóa đơn`
          : offer === "ReturnAllGoods" ? "gợi ý trả lại toàn bộ hàng"
            : "chưa đồng ý mức giảm, mời bạn chọn lại";
      return `${text(n, "cooperative_short_name")} ${what} (hóa đơn ${text(n, "invoice_code")}).${tail("Lời nhắn", text(n, "note"))} Bấm để xem.`;
    },
    icon: "zi-warning-circle",
    tone: "neutral",
    to: recordPage("/account/claims", "/account/claims"),
  },
  PROVENANCE_WITHDRAWN: {
    title: "Thu hồi thông tin nguồn gốc",
    body: (n) => has(n)
      ? `${text(n, "cooperative_short_name")}: thông tin nguồn gốc của lô hàu ${text(n, "lot_code")} (hóa đơn ${texts(n, "invoice_codes").join(", ")}) đã bị thu hồi. Bạn không cần trả lại hàu. Vui lòng gọi ${text(n, "cooperative_phone") || "HTX"}.`
      : `Thông tin nguồn gốc của lô ${n.relatedRecordCode ?? ""} đã bị thu hồi. Vui lòng gọi HTX.`,
    icon: "zi-warning",
    tone: "warning",
    to: page("/account/invoices"),
  },
  TRACE_QR_SENT: { title: "Đã gửi mã QR truy xuất", body: () => "Mã QR truy xuất nguồn gốc đã được gửi.", icon: "zi-qrline", tone: "success", to: page("/account/invoices") },
};

export const OTHER: Kind = { title: "Thông báo mới", body: () => "Bạn có một thông báo mới từ HTX.", icon: "zi-notif", tone: "neutral" };

export const kindOf = (n: N) => KINDS[n.type] ?? OTHER;

/** Thông báo phiếu cân chỉ dành cho Chủ HTX (chốt 03/12/2026). */
const OWNER_ONLY_TYPES = ["HARVEST_WEIGHING_DISPUTED", "HARVEST_WEIGHING_AGREED"];

/** Thông báo người này được đọc. Server bản cũ gửi thông báo phiếu cân cho cả Quản lý vùng và giữ lại thông báo đã gửi, nên app không hiện chúng cho ai ngoài Chủ HTX. */
export const canReadNotice = (n: N, owner: boolean): boolean => owner || !OWNER_ONLY_TYPES.includes(n.type);

/**
 * Màn mở ra khi bấm thông báo; null khi loại này chưa có màn trên điện thoại. Phiếu cân phía HTX chỉ Chủ HTX xem được (chốt 03/12/2026): người khác nhận thông báo cân
 * thì chỉ đọc nội dung, không bị dẫn vào màn khóa.
 */
export function notificationTarget(n: N, owner: boolean): string | null {
  const to = KINDS[n.type]?.to?.(n) ?? null;
  return to?.startsWith("/manage/weighings") && !owner ? null : to;
}
