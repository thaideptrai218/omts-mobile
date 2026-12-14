import type { MemberState, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import type { WeekPerson } from "@/features/workforce/models/WeekPerson";
import { shiftDay } from "@/features/workforce/utils/workPlanText";
import { date } from "@/utils/format";

const WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const dayOfWeek = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

/** Thứ Hai của tuần có ngày này. */
export const weekStart = (day: string) => shiftDay(day, -((dayOfWeek(day) + 6) % 7));
/** Bảy ngày của tuần, từ Thứ Hai. */
export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => shiftDay(monday, i));
/** "Thứ Ba 08/12/2026". */
export const dayTitle = (day: string) => `${WEEKDAYS[dayOfWeek(day)]} ${date(day)}`;
/** "07/12/2026 đến 13/12/2026". */
export const weekTitle = (monday: string) => `${date(monday)} đến ${date(shiftDay(monday, 6))}`;

/** Người giữ một chỗ trong kế hoạch: đang được mời hoặc đã nhận việc; từ chối và lời mời không thành công thì không. */
const HOLDS: MemberState[] = ["Invited", "Accepted", "ConfirmedOnBehalf"];

/** Ai có việc ngày nào trong tuần, theo tên. Kế hoạch đã hủy không tính; kế hoạch phải có danh sách người (đọc từ chi tiết). */
export function peopleOfWeek(plans: WorkDayPlan[]): WeekPerson[] {
  const people = new Map<string, WeekPerson>();
  for (const plan of plans) {
    if (plan.status === "Cancelled") continue;
    for (const member of plan.members ?? []) {
      if (!HOLDS.includes(member.state)) continue;
      const person = people.get(member.employeeId) ?? { id: member.employeeId, name: member.name, jobs: [] };
      person.jobs.push({ plan, waiting: member.state === "Invited" });
      people.set(member.employeeId, person);
    }
  }
  const when = (plan: WorkDayPlan) => `${plan.workDate}${plan.startsAt ?? ""}`;
  for (const person of people.values()) person.jobs.sort((a, b) => when(a.plan).localeCompare(when(b.plan)));
  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
}
