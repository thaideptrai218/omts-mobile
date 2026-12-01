import type { CageWriteFailure, LotWeighingSheet, NewCageWrite, PendingCage } from "@/features/sales/models/LotWeighing";

/** Màn hình đang xem hàng đợi: nhận danh sách chưa lưu xong và phiếu cân mới sau mỗi lần server trả lời. */
export type CageQueueListener = {
  onChange: (items: readonly PendingCage[]) => void;
  onSaved: (sheet: LotWeighingSheet) => void;
  /** Phiếu cân trên màn hình đã cũ (một lần xóa đã xong từ trước): tải lại. */
  onStale: () => void;
  /** Lồng gửi lại không kèm số đã được lưu vào lồng khác lồng đã chọn (lồng đã chọn bị máy khác cân mất). */
  onMoved: (from: number, to: number) => void;
};

/**
 * Hàng đợi ghi lồng của một phiếu cân: người cân gõ lồng kế tiếp ngay, không đợi lồng trước lưu xong. Thêm lồng, sửa kg và xóa lồng đều đi qua
 * cùng hàng đợi và được gửi lần lượt từng thao tác một, theo thứ tự người dùng làm, nên câu trả lời của thao tác sau luôn là phiếu cân mới nhất
 * (không có thao tác nào ghi đè kết quả của thao tác làm sau nó). Mỗi thao tác giữ một mã riêng cho tới khi lưu xong, kể cả khi gửi lại sau lỗi,
 * nên server không cân trùng. Thao tác lỗi không chặn các thao tác sau; nó nằm lại hàng với trạng thái "failed" cho tới khi gửi lại hoặc bỏ.
 * Hàng đợi sống ngoài màn hình (xem `queueFor`): rời phiếu cân thì các thao tác còn lại vẫn được gửi nốt, mở lại phiếu cân thì thấy lại dòng chưa lưu.
 * Lồng thêm lỗi mà chưa biết server đã lưu chưa (`uncertain`) không bỏ được, chỉ gửi lại: gửi lại cùng mã thì server không cân trùng, còn bỏ đi
 * thì có thể làm mất một lồng đã lưu khỏi hàng mà người cân không biết.
 */
export class CageSaveQueue {
  private items: PendingCage[] = [];
  private running = false;
  private listener: CageQueueListener | null = null;
  /** Lồng đã xóa xong qua hàng đợi này: sửa lồng đó mà server báo không thấy là hậu quả của chính lần xóa. */
  private readonly removed = new Set<string>();
  /** Số các lồng trên phiếu cân lần cuối hàng đợi biết, để biết lồng gửi lại không kèm số rơi vào lồng nào. */
  private lastNumbers: Set<number> | null = null;
  private cancelled = false;

  constructor(
    private readonly send: (write: PendingCage) => Promise<LotWeighingSheet>,
    private readonly classify: (error: unknown) => CageWriteFailure,
    private readonly newId: () => string,
    private readonly onDispose: () => void = () => undefined,
    /** Số các lồng của bên này trên một phiếu cân. */
    private readonly numbersOf: (sheet: LotWeighingSheet) => number[] = () => [],
  ) {}

  /** Phiếu cân màn hình đang có (tải lần đầu, tải lại): làm mốc để nhận ra lồng nào vừa được lưu. */
  observe(sheet: LotWeighingSheet) {
    this.lastNumbers = new Set(this.numbersOf(sheet));
  }

  /** Đăng xuất: bỏ hết thao tác, không gửi thêm gì (token đã bị xóa) và không báo màn hình. */
  clear() {
    this.cancelled = true;
    this.items = [];
    this.listener = null;
  }

  /** Các thao tác chưa lưu xong, theo thứ tự làm. */
  get pending(): readonly PendingCage[] {
    return this.items;
  }

  /** Gắn một màn hình vào hàng đợi; trả về hàm gỡ ra. Gỡ xong mà hàng đã trống thì hàng đợi tự hủy. */
  attach(listener: CageQueueListener): () => void {
    this.listener = listener;
    return () => {
      if (this.listener === listener) this.listener = null;
      this.disposeIfIdle();
    };
  }

  /** Đưa một thao tác vào hàng và bắt đầu gửi nếu hàng đang rảnh. Trả về mã thao tác. */
  enqueue(write: NewCageWrite): string {
    const operationId = this.newId();
    this.items = [...this.items, { ...write, operationId, fixedNumber: true, status: "saving", error: "", uncertain: false }];
    this.changed();
    void this.drain();
    return operationId;
  }

  /** Gửi lại một thao tác lỗi, giữ nguyên mã thao tác. */
  retry(operationId: string) {
    if (!this.items.some((i) => i.operationId === operationId && i.status === "failed")) return;
    this.items = this.items.map((i) => (i.operationId === operationId ? { ...i, status: "saving", error: "", uncertain: false } : i));
    this.changed();
    void this.drain();
  }

  /** Bỏ một thao tác lỗi (không bỏ được thao tác đang gửi, hay lồng thêm chưa chắc đã lưu). */
  discard(operationId: string) {
    this.items = this.items.filter((i) => !(i.operationId === operationId && i.status === "failed" && !(i.kind === "add" && i.uncertain)));
    this.changed();
    this.disposeIfIdle();
  }

  private changed() {
    this.listener?.onChange(this.items);
  }

  private disposeIfIdle() {
    if (!this.running && !this.listener && this.items.length === 0) this.onDispose();
  }

  private patch(operationId: string, change: Partial<PendingCage>) {
    this.items = this.items.map((i) => (i.operationId === operationId ? { ...i, ...change } : i));
  }

  private async drain() {
    if (this.running) return;
    this.running = true;
    try {
      for (let next = this.items.find((i) => i.status === "saving"); next && !this.cancelled; next = this.items.find((i) => i.status === "saving")) {
        const current = next;
        try {
          const sheet = await this.send(current);
          if (this.cancelled) return;
          const before = this.lastNumbers;
          const after = this.numbersOf(sheet);
          this.lastNumbers = new Set(after);
          const landed = current.kind === "add" && !current.fixedNumber && before ? after.filter((n) => !before.has(n)) : [];
          this.items = this.items.filter((i) => i.operationId !== current.operationId);
          if (current.kind === "remove" && current.cageId) this.removed.add(current.cageId);
          // Hai cập nhật cùng một lượt (React gộp lại) nên lồng chuyển từ "đang lưu" sang phiếu cân mà không nhấp nháy.
          this.changed();
          this.listener?.onSaved(sheet);
          if (landed.length === 1 && landed[0] !== current.number) this.listener?.onMoved(current.number, landed[0]);
        } catch (error) {
          if (this.cancelled) return;
          const failure = this.classify(error);
          const gone = current.cageId !== null && failure.notFound;
          if (gone && (current.kind === "remove" || (current.kind === "update" && this.removed.has(current.cageId!)))) {
            // Gửi lại lệnh xóa mà server báo lồng không còn: lần xóa trước đã thành công (câu trả lời bị mất). Sửa một lồng mà chính hàng đợi này đã xóa
            // cũng vậy. Không phải lỗi: bỏ thao tác và tải lại phiếu cân.
            this.removed.add(current.cageId!);
            this.items = this.items.filter((i) => i.operationId !== current.operationId);
            this.changed();
            this.listener?.onStale();
          } else if (gone && current.kind === "update") {
            this.patch(current.operationId, { status: "failed", error: "Lồng này không còn trên phiếu cân", uncertain: false });
            this.changed();
          } else if (current.kind === "add" && current.fixedNumber && failure.numberRejected) {
            // Lồng đã chọn bị lấy mất (máy khác vừa cân): gửi lại một lần không kèm số, server lấy lồng trống thấp nhất.
            this.patch(current.operationId, { fixedNumber: false });
          } else {
            this.patch(current.operationId, { status: "failed", error: failure.text, uncertain: failure.uncertain });
          }
          this.changed();
        }
      }
    } finally {
      this.running = false;
      this.disposeIfIdle();
    }
  }
}

const registry = new Map<string, CageSaveQueue>();

/** Đăng xuất hoặc hết phiên: xóa mọi hàng đợi để thao tác của người này không rơi sang người khác dùng máy sau. */
export function clearQueues() {
  registry.forEach((queue) => queue.clear());
  registry.clear();
}

/** Hàng đợi đang sống của một phiếu cân (khóa `${bên}:${lotId}`), nếu có. */
export const peekQueue = (key: string): CageSaveQueue | undefined => registry.get(key);

/**
 * Hàng đợi của một phiếu cân, tạo nếu chưa có. Hàng đợi nằm ngoài vòng đời màn hình: rời màn hình rồi mở lại, các thao tác đang gửi hoặc bị lỗi
 * vẫn ở đó. Hàng tự bỏ khỏi bảng khi không còn thao tác nào và không có màn hình nào gắn vào.
 */
export function queueFor(key: string, create: (dispose: () => void) => CageSaveQueue): CageSaveQueue {
  const existing = registry.get(key);
  if (existing) return existing;
  const queue: CageSaveQueue = create(() => {
    if (registry.get(key) === queue) registry.delete(key);
  });
  registry.set(key, queue);
  return queue;
}
