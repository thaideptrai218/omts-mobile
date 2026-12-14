/** Một giá trị đổi trong một lần sửa: tên trường tiếng Việt, giá trị cũ, mới và đơn vị. */
export type RecordHistoryChange = { field: string; label: string | null; from: string | null; to: string | null; unit: string | null };

export type RecordHistoryEntry = {
  eventId: string;
  at: string;
  byName: string;
  byRole: string | null;
  action: string;
  actionLabel: string | null;
  reason: string | null;
  note: string | null;
  changes: RecordHistoryChange[];
};

/** Lịch sử của một bản ghi nuôi trồng, việc cũ nhất trước (`GET api/<loại>/{id}/history`). */
export type RecordHistory = { recordCode: string | null; entries: RecordHistoryEntry[] };

/** Loại bản ghi có lịch sử, theo đường dẫn của máy chủ. */
export type HistoryKind = "harvest-lots" | "seeding-records" | "material-usages" | "cultivation-logs" | "nursery-batches" | "cultivation-cycles" | "product-disposals";
