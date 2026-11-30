import type { LotWeighingSheet, PendingCage } from "@/features/sales/models/LotWeighing";
import { describe, expect, it } from "vitest";

import { CageSaveQueue } from "@/features/sales/utils/cageSaveQueue";

const sheet = (n: number) => ({ cageSlots: 10, cages: Array.from({ length: n }) }) as unknown as LotWeighingSheet;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const settle = async () => {
  for (let i = 0; i < 6; i++) await flush();
};

function setup(send: (cage: PendingCage) => Promise<LotWeighingSheet>) {
  let ids = 0;
  const snapshots: PendingCage[][] = [];
  const saved: LotWeighingSheet[] = [];
  const queue = new CageSaveQueue(send, (items) => snapshots.push([...items]), (s) => saved.push(s), (e) => `lỗi: ${(e as Error).message}`, () => `op-${++ids}`);
  return { queue, snapshots, saved };
}

describe("CageSaveQueue", () => {
  it("lets several cages be queued while the first is still saving and sends them one at a time in order", async () => {
    const sent: number[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const { queue, saved } = setup(async (cage) => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await flush();
      sent.push(cage.number);
      inFlight--;
      return sheet(sent.length);
    });
    queue.enqueue(1, 48.5);
    queue.enqueue(2, 50);
    queue.enqueue(3, 47);
    expect(queue.pending.map((p) => p.status)).toEqual(["saving", "saving", "saving"]);
    await settle();
    expect(sent).toEqual([1, 2, 3]);
    expect(maxInFlight).toBe(1);
    expect(queue.pending).toHaveLength(0);
    expect(saved).toHaveLength(3);
  });

  it("keeps a failed cage, does not block the next ones, and retries with the same operation id", async () => {
    const calls: { id: string; number: number }[] = [];
    let failFirst = true;
    const { queue } = setup(async (cage) => {
      calls.push({ id: cage.operationId, number: cage.number });
      if (cage.number === 2 && failFirst) throw new Error("mất mạng");
      return sheet(1);
    });
    queue.enqueue(1, 10);
    const failedId = queue.enqueue(2, 20);
    queue.enqueue(3, 30);
    await settle();

    expect(queue.pending).toEqual([{ operationId: failedId, number: 2, kg: 20, status: "failed", error: "lỗi: mất mạng" }]);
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

  it("gives every cage its own operation id", () => {
    const { queue } = setup(() => new Promise(() => undefined));
    const a = queue.enqueue(1, 1);
    const b = queue.enqueue(2, 1);
    expect(a).not.toBe(b);
  });

  it("discards a failed cage but not one that is still saving", async () => {
    const { queue } = setup(async (cage) => {
      if (cage.number === 1) throw new Error("x");
      return new Promise<LotWeighingSheet>(() => undefined);
    });
    const failed = queue.enqueue(1, 5);
    const waiting = queue.enqueue(2, 6);
    await settle();
    queue.discard(waiting);
    expect(queue.pending.map((p) => p.number)).toEqual([1, 2]);
    queue.discard(failed);
    expect(queue.pending.map((p) => p.number)).toEqual([2]);
  });

  it("keeps sending after the screen is closed but stops updating it", async () => {
    const sent: number[] = [];
    const { queue, snapshots, saved } = setup(async (cage) => {
      sent.push(cage.number);
      return sheet(1);
    });
    queue.enqueue(1, 5);
    queue.enqueue(2, 6);
    queue.setMuted(true);
    const changes = snapshots.length;
    await settle();
    expect(sent).toEqual([1, 2]);
    expect(snapshots).toHaveLength(changes);
    expect(saved).toHaveLength(0);
  });
});
