import type { WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";

/** Một người trong lịch tuần và các kế hoạch của họ; `waiting` là lời mời chưa trả lời. */
export type WeekPerson = { id: string; name: string; jobs: { plan: WorkDayPlan; waiting: boolean }[] };
