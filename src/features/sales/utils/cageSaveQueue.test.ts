import type { CageWriteFailure, NewCageWrite, PendingCage, WeighingSheetView } from "@/features/sales/models/LotWeighing";
import { describe, expect, it } from "vitest";

import { CageSaveQueue, clearQueues, peekQueue, queueFor } from "@/features/sales/utils/cageSaveQueue";

const sheet = (n: number) => ({ cages: Array.from({ length: n }, (_, i) => ({ number: i + 1 })) }) as unknown as WeighingSheetView;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const settle = async () => {
  for (let i = 0; i < 8; i++) await flush();
};
const add = (number: number, kg: number, sheetId = "sheet-1"): NewCageWrite => ({ lotId: "lot-1", sheetId, kind: "add", cageId: null, number, kg });

/** Lỗi của test: "net" là không nhận được câu trả lời, "number" là server từ chối số lồng, "404" là lồng không còn, "409" là phiếu hay lô đã khác, còn lại là lỗi thường. */
const classify = (error: unknown): CageWriteFailure => {
  const message = (error as Error).message;
  return { text: `lỗi: ${message}`, uncertain: message === "net", numberRejected: message === "number", notFound: message === "404", refused: message === "409" };
};

function setup(send: (write: PendingCage) => Promise<WeighingSheetView>) {
  let ids = 0;
  const changes: (readonly PendingCage[])[] = [];
  const saved: WeighingSheetView[] = [];
  let disposed = 0;
  const queue = new CageSaveQueue(send, classify, () => `op-${++ids}`, () => { disposed++; });
  let stale = 0;
  const detach = queue.attach({ onChange: (items) => changes.push(items), onSaved: (s) => saved.push(s), onStale: () => { stale++; } });
  return { queue, changes, saved, detach, disposed: () => disposed, stale: () => stale };
}

describe("CageSaveQueue", () => {
  it("lets several cages be queued while the first is still saving and sends them one at a time in order", async () => {
    const sent: number[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const { queue, saved } = setup(async (write) => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await flush();
      sent.push(write.number);
      inFlight--;
      return sheet(sent.length);
    });
    queue.enqueue(add(1, 48.5));
    queue.enqueue(add(2, 50));
    queue.enqueue(add(3, 47));
    expect(queue.pending.map((p) => p.status)).toEqual(["saving", "saving", "saving"]);
    await settle();
    expect(sent).toEqual([1, 2, 3]);
    expect(maxInFlight).toBe(1);
    expect(queue.pending).toHaveLength(0);
    expect(saved).toHaveLength(3);
  });

  it("sends adds, edits and deletes in the order the user made them, so the last reply is the newest sheet", async () => {
    const order: string[] = [];
    const { queue, saved } = setup(async (write) => {
      await flush();
      order.push(`${write.kind}:${write.number}`);
      return sheet(order.length);
    });
    queue.enqueue(add(1, 10));
    queue.enqueue({ lotId: "lot-1", sheetId: "sheet-1", kind: "update", cageId: "c1", number: 1, kg: 11 });
    queue.enqueue(add(2, 20));
    queue.enqueue({ lotId: "lot-1", sheetId: "sheet-1", kind: "remove", cageId: "c1", number: 1, kg: 11 });
    await settle();
    expect(order).toEqual(["add:1", "update:1", "add:2", "remove:1"]);
    expect(saved.map((s) => s.cages.length)).toEqual([1, 2, 3, 4]);
  });

  it("keeps the sheet id of each write", async () => {
    const sheets: string[] = [];
    const { queue } = setup(async (write) => {
      sheets.push(write.sheetId);
      return sheet(1);
    });
    queue.enqueue(add(1, 5, "sheet-a"));
    queue.enqueue(add(1, 5, "sheet-b"));
    await settle();
    expect(sheets).toEqual(["sheet-a", "sheet-b"]);
  });

  it("keeps a failed cage, does not block the next ones, and retries with the same operation id", async () => {
    const calls: { id: string; number: number }[] = [];
    let failFirst = true;
    const { queue } = setup(async (write) => {
      calls.push({ id: write.operationId, number: write.number });
      if (write.number === 2 && failFirst) throw new Error("boom");
      return sheet(1);
    });
    queue.enqueue(add(1, 10));
    const failedId = queue.enqueue(add(2, 20));
    queue.enqueue(add(3, 30));
    await settle();

    expect(queue.pending).toMatchObject([{ operationId: failedId, number: 2, kg: 20, status: "failed", error: "lỗi: boom", uncertain: false }]);
    expect(calls.map((c) => c.number)).toEqual([1, 2, 3]);

    failFirst = false;
    queue.retry(failedId);
    expect(queue.pending[0].status).toBe("saving");
    await settle();
    expect(queue.pending).toHaveLength(0);
    const retried = calls.filter((c) => c.number === 2);
    expect(retried).toHaveLength(2);
    expect(retried[1].id).toBe(retried[0].id);
  });

  it("marks a failure with no answer as uncertain and keeps the operation id on resend", async () => {
    let attempts = 0;
    const ids: string[] = [];
    const { queue } = setup(async (write) => {
      ids.push(write.operationId);
      if (++attempts === 1) throw new Error("net");
      return sheet(1);
    });
    queue.enqueue(add(1, 10));
    await settle();
    expect(queue.pending[0]).toMatchObject({ status: "failed", uncertain: true });
    queue.retry(queue.pending[0].operationId);
    expect(queue.pending[0].uncertain).toBe(false);
    await settle();
    expect(ids[1]).toBe(ids[0]);
    expect(queue.pending).toHaveLength(0);
  });

  it("never moves a typed cage to another number: a rejected number stays as an error row and the sheet is read again", async () => {
    const sent: number[] = [];
    const { queue, stale } = setup(async (write) => {
      sent.push(write.number);
      throw new Error("number");
    });
    const id = queue.enqueue(add(5, 10));
    await settle();
    expect(sent).toEqual([5]);
    expect(queue.pending).toMatchObject([{ operationId: id, number: 5, status: "failed", uncertain: false }]);
    expect(queue.pending[0].error).toContain("Lồng này vừa được máy khác cân");
    expect(stale()).toBe(1);
    queue.discard(id);
    expect(queue.pending).toHaveLength(0);
  });

  it("reads the sheet again when the server refuses the write (409): the lot is full, the sheet is invoiced", async () => {
    const { queue, stale } = setup(async () => {
      throw new Error("409");
    });
    queue.enqueue(add(5, 10));
    await settle();
    expect(queue.pending).toMatchObject([{ number: 5, status: "failed", error: "lỗi: 409", uncertain: false }]);
    expect(stale()).toBe(1);
  });

  it("gives every write its own operation id", () => {
    const { queue } = setup(() => new Promise(() => undefined));
    const a = queue.enqueue(add(1, 1));
    const b = queue.enqueue(add(2, 1));
    expect(a).not.toBe(b);
  });

  it("discards a failed cage but not one that is still saving", async () => {
    const { queue } = setup(async (write) => {
      if (write.number === 1) throw new Error("x");
      return new Promise<WeighingSheetView>(() => undefined);
    });
    const failed = queue.enqueue(add(1, 5));
    const waiting = queue.enqueue(add(2, 6));
    await settle();
    queue.discard(waiting);
    expect(queue.pending.map((p) => p.number)).toEqual([1, 2]);
    queue.discard(failed);
    expect(queue.pending.map((p) => p.number)).toEqual([2]);
  });

  it("keeps sending after the screen is detached, without updating it", async () => {
    const sent: number[] = [];
    const { queue, changes, saved, detach } = setup(async (write) => {
      sent.push(write.number);
      return sheet(1);
    });
    queue.enqueue(add(1, 5));
    queue.enqueue(add(2, 6));
    detach();
    const seen = changes.length;
    await settle();
    expect(sent).toEqual([1, 2]);
    expect(changes).toHaveLength(seen);
    expect(saved).toHaveLength(0);
  });

  it("disposes itself only when it is empty and no screen is attached", async () => {
    const { queue, detach, disposed } = setup(async () => sheet(1));
    queue.enqueue(add(1, 5));
    detach();
    expect(disposed()).toBe(0);
    await settle();
    expect(disposed()).toBe(1);
  });

  it("keeps a failed cage alive so it is there when the screen is opened again", async () => {
    const { queue, detach, disposed } = setup(async () => {
      throw new Error("boom");
    });
    queue.enqueue(add(1, 5));
    await settle();
    detach();
    expect(disposed()).toBe(0);
    expect(queue.pending).toHaveLength(1);
  });
});

describe("CageSaveQueue when the answer to an add was lost", () => {
  it("cannot discard an uncertain add, only resend it", async () => {
    const { queue } = setup(async () => {
      throw new Error("net");
    });
    const id = queue.enqueue(add(1, 10));
    await settle();
    queue.discard(id);
    expect(queue.pending).toMatchObject([{ operationId: id, status: "failed", uncertain: true }]);
  });

  it("can discard an add once it failed for certain", async () => {
    let attempts = 0;
    const { queue } = setup(async () => {
      throw new Error(++attempts === 1 ? "net" : "boom");
    });
    const id = queue.enqueue(add(1, 10));
    await settle();
    queue.retry(id);
    await settle();
    expect(queue.pending[0]).toMatchObject({ status: "failed", uncertain: false });
    queue.discard(id);
    expect(queue.pending).toHaveLength(0);
  });
});

describe("clearQueues", () => {
  it("empties every queue and stops sending, without telling the screen", async () => {
    let sends = 0;
    const saved: WeighingSheetView[] = [];
    const make = (dispose: () => void) => new CageSaveQueue(async () => { sends++; await flush(); return sheet(1); }, classify, () => "op", dispose);
    const queue = queueFor("cooperative:sheet-z", make);
    queue.attach({ onChange: () => undefined, onSaved: (s) => saved.push(s), onStale: () => undefined });
    queue.enqueue(add(1, 5, "sheet-z"));
    queue.enqueue(add(2, 6, "sheet-z"));
    clearQueues();
    await settle();
    expect(sends).toBe(1);
    expect(saved).toHaveLength(0);
    expect(queue.pending).toHaveLength(0);
    expect(peekQueue("cooperative:sheet-z")).toBeUndefined();
  });
});

describe("CageSaveQueue when a cage is already gone (404)", () => {
  const remove = (cageId: string): NewCageWrite => ({ lotId: "lot-1", sheetId: "sheet-1", kind: "remove", cageId, number: 1, kg: 10 });
  const update = (cageId: string): NewCageWrite => ({ lotId: "lot-1", sheetId: "sheet-1", kind: "update", cageId, number: 1, kg: 12 });

  it("treats a resent remove that answers 404 as done: drops it and asks for a reload, no error row", async () => {
    let attempts = 0;
    const { queue, stale } = setup(async () => {
      if (++attempts === 1) throw new Error("net");
      throw new Error("404");
    });
    queue.enqueue(remove("c1"));
    await settle();
    expect(queue.pending).toMatchObject([{ status: "failed", uncertain: true }]);
    queue.retry(queue.pending[0].operationId);
    await settle();
    expect(queue.pending).toHaveLength(0);
    expect(stale()).toBe(1);
  });

  it("treats an update of a cage this queue removed earlier as done, and reloads", async () => {
    const { queue, stale } = setup(async (write) => {
      if (write.kind === "update") throw new Error("404");
      return sheet(1);
    });
    queue.enqueue(remove("c1"));
    queue.enqueue(update("c1"));
    await settle();
    expect(queue.pending).toHaveLength(0);
    expect(stale()).toBe(1);
  });

  it("keeps an update that answers 404 for a cage this queue did not remove as an error row", async () => {
    const { queue, stale } = setup(async () => {
      throw new Error("404");
    });
    queue.enqueue(update("c9"));
    await settle();
    expect(queue.pending).toMatchObject([{ kind: "update", status: "failed", error: "Lồng này không còn trên phiếu cân", uncertain: false }]);
    expect(stale()).toBe(0);
  });

  it("does not treat a 404 on an add as done", async () => {
    const { queue, stale } = setup(async () => {
      throw new Error("404");
    });
    queue.enqueue(add(1, 5));
    await settle();
    expect(queue.pending).toMatchObject([{ kind: "add", status: "failed" }]);
    expect(stale()).toBe(0);
  });
});

describe("queueFor", () => {
  it("returns the same queue for the same key until it is disposed, then a new one", () => {
    const make = (dispose: () => void) => new CageSaveQueue(async () => sheet(1), classify, () => "op", dispose);
    const first = queueFor("cooperative:sheet-x", make);
    expect(queueFor("cooperative:sheet-x", make)).toBe(first);
    expect(peekQueue("cooperative:sheet-x")).toBe(first);
    expect(peekQueue("trader:sheet-x")).toBeUndefined();

    const detach = first.attach({ onChange: () => undefined, onSaved: () => undefined, onStale: () => undefined });
    detach();
    expect(peekQueue("cooperative:sheet-x")).toBeUndefined();
    expect(queueFor("cooperative:sheet-x", make)).not.toBe(first);
  });

  it("brings back the failed writes when a screen attaches again", async () => {
    const make = (dispose: () => void) => new CageSaveQueue(async () => { throw new Error("boom"); }, classify, () => "op", dispose);
    const queue = queueFor("trader:sheet-y", make);
    const detach = queue.attach({ onChange: () => undefined, onSaved: () => undefined, onStale: () => undefined });
    queue.enqueue(add(1, 5, "sheet-y"));
    await settle();
    detach();
    expect(peekQueue("trader:sheet-y")?.pending).toMatchObject([{ number: 1, status: "failed" }]);
  });
});
