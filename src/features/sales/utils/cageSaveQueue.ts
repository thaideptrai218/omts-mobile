import type { LotWeighingSheet, PendingCage } from "@/features/sales/models/LotWeighing";

/**
 * Hàng đợi lưu lồng: người cân gõ lồng kế tiếp ngay, không đợi lồng trước lưu xong. Các lồng được gửi lần lượt từng lồng một, theo thứ tự nhập,
 * mỗi lồng giữ một mã thao tác riêng cho tới khi lưu xong (kể cả khi gửi lại sau lỗi) nên server không cân trùng.
 * Lồng lỗi không chặn các lồng sau; nó nằm lại hàng với trạng thái "failed" cho tới khi gửi lại hoặc bỏ.
 */
export class CageSaveQueue {
  private items: PendingCage[] = [];
  private running = false;
  private muted = false;

  constructor(
    private readonly send: (cage: PendingCage) => Promise<LotWeighingSheet>,
    private readonly onChange: (items: PendingCage[]) => void,
    private readonly onSaved: (sheet: LotWeighingSheet) => void,
    private readonly describe: (error: unknown) => string,
    private readonly newId: () => string,
  ) {}

  /** Các lồng chưa lưu xong, theo thứ tự nhập. */
  get pending(): readonly PendingCage[] {
    return this.items;
  }

  /** Thêm một lồng vào hàng và bắt đầu gửi nếu hàng đang rảnh. Trả về mã thao tác của lồng. */
  enqueue(number: number, kg: number): string {
    const operationId = this.newId();
    this.items = [...this.items, { operationId, number, kg, status: "saving", error: "" }];
    this.changed();
    void this.drain();
    return operationId;
  }

  /** Gửi lại một lồng lỗi, giữ nguyên mã thao tác, số lồng và kg. */
  retry(operationId: string) {
    if (!this.items.some((i) => i.operationId === operationId && i.status === "failed")) return;
    this.items = this.items.map((i) => (i.operationId === operationId ? { ...i, status: "saving", error: "" } : i));
    this.changed();
    void this.drain();
  }

  /** Bỏ một lồng lỗi (không bỏ được lồng đang gửi). */
  discard(operationId: string) {
    this.items = this.items.filter((i) => !(i.operationId === operationId && i.status === "failed"));
    this.changed();
  }

  /** Màn hình đã đóng (`true`): các lồng còn trong hàng vẫn được gửi, nhưng không cập nhật giao diện nữa. */
  setMuted(muted: boolean) {
    this.muted = muted;
  }

  private changed() {
    if (!this.muted) this.onChange(this.items);
  }

  private async drain() {
    if (this.running) return;
    this.running = true;
    try {
      for (let next = this.items.find((i) => i.status === "saving"); next; next = this.items.find((i) => i.status === "saving")) {
        const current = next;
        try {
          const sheet = await this.send(current);
          this.items = this.items.filter((i) => i.operationId !== current.operationId);
          // Hai cập nhật cùng một lượt (React gộp lại) nên lồng chuyển từ "đang lưu" sang phiếu cân mà không nhấp nháy.
          this.changed();
          if (!this.muted) this.onSaved(sheet);
        } catch (error) {
          this.items = this.items.map((i) => (i.operationId === current.operationId ? { ...i, status: "failed", error: this.describe(error) } : i));
          this.changed();
        }
      }
    } finally {
      this.running = false;
    }
  }
}
