import type { SeedLot, SeedLotFilter, SeedLotPage, SeedLotQuery } from "@/features/farming/models/SeedLot";
import { api } from "@/services/httpClient";
import { queryString } from "@/utils/queryString";

const FILTER_STATES: Record<SeedLotFilter, string | undefined> = {
  all: undefined, left: "Unused,Nursing,PartlySeeded", done: "FullySeeded,FullyReturned,FullyLost,UsedUp",
};

/** Các lô giống đã nhập, mới nhất trước. */
export const listSeedLots = ({ filter, zoneId, search, from, to }: SeedLotQuery, page: number) =>
  api<SeedLotPage>(`/api/seed-lots${queryString({ state: FILTER_STATES[filter], zoneId, search, from, to, sort: "receivedAt", sortDir: "desc", page, pageSize: 20 })}`);

export const getSeedLot = (id: string) => api<SeedLot>(`/api/seed-lots/${id}`);
