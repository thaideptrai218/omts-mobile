import { describe, expect, it } from "vitest";

import { type DeviceIdStore, isDeviceId, resolveDeviceId } from "@/utils/deviceId";

const memory = (initial: string | null = null, writable = true) => {
  const store = { value: initial, writes: 0 } as { value: string | null; writes: number };
  const api: DeviceIdStore = {
    read: () => store.value,
    write: (v) => { if (writable) { store.value = v; store.writes++; } },
  };
  return { api, store };
};
const ID = "3f2b8c1e-6a4d-4e0b-9d57-1c2a3b4c5d6e";

describe("resolveDeviceId", () => {
  it("creates one id on first use and writes it to every store", () => {
    const zalo = memory();
    const local = memory();
    const id = resolveDeviceId([zalo.api, local.api], () => ID);
    expect(id).toBe(ID);
    expect(zalo.store.value).toBe(ID);
    expect(local.store.value).toBe(ID);
  });

  it("keeps the stored id across launches and never calls create again", () => {
    const zalo = memory(ID);
    const local = memory(null);
    const id = resolveDeviceId([zalo.api, local.api], () => { throw new Error("must not create"); });
    expect(id).toBe(ID);
    expect(zalo.store.writes).toBe(0);
    expect(local.store.value).toBe(ID);
  });

  it("falls back to localStorage when Zalo storage is empty or not allowed", () => {
    const zalo = memory(null, false);
    const local = memory(ID);
    expect(resolveDeviceId([zalo.api, local.api], () => "unused-created-id")).toBe(ID);
  });

  it("prefers the Zalo id when both stores hold different ones and repairs the other", () => {
    const other = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    const zalo = memory(ID);
    const local = memory(other);
    expect(resolveDeviceId([zalo.api, local.api], () => "x")).toBe(ID);
    expect(local.store.value).toBe(ID);
  });

  it("replaces a corrupt stored value", () => {
    const zalo = memory("<script>");
    expect(resolveDeviceId([zalo.api], () => ID)).toBe(ID);
    expect(zalo.store.value).toBe(ID);
  });

  it("still returns a usable id when no store can be written", () => {
    expect(resolveDeviceId([memory(null, false).api], () => ID)).toBe(ID);
  });
});

describe("isDeviceId", () => {
  it("accepts a UUID and rejects empty, short or odd values", () => {
    expect(isDeviceId(ID)).toBe(true);
    expect(isDeviceId("")).toBe(false);
    expect(isDeviceId("abc")).toBe(false);
    expect(isDeviceId("id with spaces!!")).toBe(false);
    expect(isDeviceId(null)).toBe(false);
  });
});
