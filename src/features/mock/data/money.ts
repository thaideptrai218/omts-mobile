import type { MockModule } from "@/features/mock/models/MockModule";

const CUSTOMERS = ["Đại lý Đức Phát", "Bà Năm Hải Sản", "Công ty Hải sản Vân Đồn"];
const METHODS = ["Tiền mặt", "Chuyển khoản"];

/** Công nợ, thu tiền, đối soát và tài khoản nhận tiền. */
export const MONEY_MODULES: MockModule[] = [
  {
    key: "receivables",
    title: "Công nợ khách hàng",
    useCases: "DEBT-03",
    summary: [{ label: "Tổng phải thu", kind: "sum", tone: "danger" }],
    records: [
      {
        id: "KH-01",
        title: "Đại lý Đức Phát",
        meta: "Tuổi nợ 8 ngày",
        amount: 85500000,
        facts: [
          ["Đầu kỳ 01/10/2026", "0 đ"],
          ["Cuối kỳ 05/11/2026", "85.500.000 đ"],
        ],
        sections: [
          {
            title: "Phát sinh trong kỳ",
            rows: [
              { title: "HD-20261028-04", meta: "28/10/2026 · Dư nợ 48.000.000 đ", value: "+48.000.000 đ", link: { module: "portWeighing", id: "HD-20261028-04" } },
              { title: "HD-20261102-01", meta: "02/11/2026 · Dư nợ 125.500.000 đ", value: "+77.500.000 đ", link: { module: "portWeighing", id: "HD-20261102-01" } },
              { title: "PT-2611-01", meta: "03/11/2026 · Dư nợ 85.500.000 đ", value: "-40.000.000 đ", link: { module: "receipts", id: "PT-2611-01" } },
            ],
          },
        ],
      },
      {
        id: "KH-03",
        title: "Công ty Hải sản Vân Đồn",
        meta: "Tuổi nợ 1 ngày",
        amount: 85000000,
        facts: [
          ["Đầu kỳ 01/10/2026", "0 đ"],
          ["Cuối kỳ 05/11/2026", "85.000.000 đ"],
        ],
        sections: [{ title: "Phát sinh trong kỳ", rows: [{ title: "HD-20261104-03", meta: "04/11/2026 · Dư nợ 85.000.000 đ", value: "+85.000.000 đ", link: { module: "portWeighing", id: "HD-20261104-03" } }] }],
      },
    ],
  },
  {
    key: "receipts",
    title: "Thu tiền khách hàng",
    useCases: "DEBT-02",
    statuses: {
      pending: { label: "Chờ xác nhận", tone: "warning" },
      confirmed: { label: "Đã xác nhận", tone: "success" },
      cancelled: { label: "Đã hủy", tone: "neutral" },
    },
    summary: [
      { label: "Đã xác nhận", kind: "sum", statuses: ["confirmed"], tone: "success" },
      { label: "Chờ xác nhận", kind: "sum", statuses: ["pending"], tone: "warning" },
    ],
    create: {
      label: "Ghi khoản thu",
      who: ["accountant"],
      idPrefix: "PT",
      titleField: "customer",
      metaFields: ["date", "method"],
      amountField: "amount",
      status: "confirmed",
      done: "Đã ghi khoản thu.",
      fields: [
        { key: "customer", label: "Khách hàng", type: "select", options: CUSTOMERS, required: true },
        { key: "amount", label: "Số tiền", type: "number", required: true },
        { key: "date", label: "Ngày thu", type: "date", required: true },
        { key: "method", label: "Hình thức", type: "select", options: METHODS, required: true },
        { key: "reference", label: "Mã giao dịch ngân hàng", type: "text" },
      ],
    },
    actions: [
      {
        label: "Xác nhận đã nhận tiền",
        from: ["pending"],
        to: "confirmed",
        who: ["accountant"],
        confirm: "Xác nhận bộ phận kế toán đã nhận đủ số tiền này?",
        done: "Đã xác nhận khoản thu.",
      },
      {
        label: "Hủy khoản thu",
        from: ["pending", "confirmed"],
        to: "cancelled",
        who: ["accountant"],
        danger: true,
        done: "Đã hủy khoản thu.",
        fields: [{ key: "reason", label: "Lý do hủy", type: "textarea", required: true }],
      },
    ],
    records: [
      {
        id: "PT-2611-01",
        title: "Đại lý Đức Phát",
        meta: "03/11/2026 · Chuyển khoản",
        amount: 40000000,
        status: "confirmed",
        facts: [
          ["Mã giao dịch", "FT26307112233"],
          ["Người ghi", "Trần Thu Hà"],
        ],
        sections: [{ title: "Trừ vào", rows: [{ title: "HD-20261102-01", value: "40.000.000 đ", link: { module: "portWeighing", id: "HD-20261102-01" } }] }],
      },
      {
        id: "PT-2611-02",
        title: "Bà Năm Hải Sản",
        meta: "03/11/2026 · Tiền mặt",
        amount: 49600000,
        status: "confirmed",
        facts: [["Người nhận tại cảng", "Lê Minh Tuấn"], ["Người xác nhận", "Trần Thu Hà"]],
        sections: [{ title: "Trừ vào", rows: [{ title: "HD-20261103-02", value: "49.600.000 đ", link: { module: "portWeighing", id: "HD-20261103-02" } }] }],
      },
      {
        id: "PT-2611-03",
        title: "Công ty Hải sản Vân Đồn",
        meta: "05/11/2026 · Tiền mặt",
        amount: 20000000,
        status: "pending",
        facts: [["Người nhận tại cảng", "Phạm Thị Lan"], ["Hóa đơn", "HD-20261104-03"]],
      },
    ],
  },
  {
    key: "reconcile",
    title: "Đối soát chuyển khoản",
    useCases: "DEBT-02",
    statuses: {
      unmatched: { label: "Chưa khớp", tone: "warning" },
      matched: { label: "Đã khớp", tone: "success" },
    },
    summary: [{ label: "Chưa khớp", kind: "sum", statuses: ["unmatched"], tone: "warning" }],
    actions: [
      {
        label: "Khớp với khách hàng",
        from: ["unmatched"],
        to: "matched",
        who: ["accountant"],
        done: "Đã khớp khoản tiền.",
        fields: [{ key: "customer", label: "Khách hàng", type: "select", options: CUSTOMERS, required: true }],
      },
    ],
    records: [
      { id: "GD-01", title: "chuyen tien hau", meta: "04/11/2026, 09:12 · Vietcombank", amount: 15000000, status: "unmatched", facts: [["Mã giao dịch", "FT26308556677"], ["Người chuyển", "NGUYEN VAN A"], ["Lý do chưa khớp", "Nội dung không có mã hóa đơn"]] },
      { id: "GD-02", title: "HD-20261102-01", meta: "03/11/2026, 14:30 · MB Bank", amount: 40000000, status: "matched", facts: [["Mã giao dịch", "FT26307112233"], ["Khách hàng", "Đại lý Đức Phát"]] },
    ],
  },
  {
    key: "refunds",
    title: "Hoàn tiền khách hàng",
    useCases: "DEBT-02, CLAIM-03",
    statuses: {
      waiting: { label: "Chờ hoàn", tone: "warning" },
      done: { label: "Đã hoàn", tone: "success" },
    },
    actions: [
      {
        label: "Ghi đã hoàn tiền",
        from: ["waiting"],
        to: "done",
        who: ["accountant"],
        done: "Đã ghi hoàn tiền.",
        fields: [
          { key: "method", label: "Hình thức", type: "select", options: METHODS, required: true },
          { key: "date", label: "Ngày hoàn", type: "date", required: true },
        ],
      },
    ],
    records: [
      { id: "HT-01", title: "Bà Năm Hải Sản", meta: "Giảm giá sau khiếu nại · HD-20261103-02", amount: 2000000, status: "waiting", facts: [["Lý do", "Giảm giá cả hóa đơn, khách đã trả đủ"], ["Người đề nghị", "Chủ HTX"]] },
    ],
  },
  {
    key: "bankAccount",
    title: "Tài khoản nhận tiền",
    useCases: "DEBT-01",
    actions: [
      {
        label: "Đổi tài khoản",
        who: [],
        done: "Đã đổi tài khoản nhận tiền.",
        updatesFacts: true,
        fields: [
          { key: "bank", label: "Ngân hàng", type: "select", options: ["MB Bank", "Vietcombank", "BIDV"], required: true },
          { key: "number", label: "Số tài khoản", type: "text", required: true },
          { key: "holder", label: "Chủ tài khoản", type: "text", required: true },
        ],
      },
    ],
    records: [
      {
        id: "TK-1",
        title: "Tài khoản đang dùng",
        facts: [
          ["Ngân hàng", "MB Bank"],
          ["Số tài khoản", "0000 1111 2222"],
          ["Chủ tài khoản", "HTX NUOI HAU VAN DON"],
        ],
      },
    ],
  },
];
