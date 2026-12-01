import type { DeadlineMinutes, PlanAvailability, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useEffect, useMemo, useState } from "react";
import { Button, Input, Sheet, useSnackbar } from "zmp-ui";
import { Chips } from "@/components/Chips/Chips";
import { Loadable } from "@/components/Loadable/Loadable";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { date } from "@/utils/format";
import { serverNow } from "@/utils/serverClock";
import { invitePlanMembers, planAvailability } from "@/features/workforce/services/workDayPlanService";
import { workLookups } from "@/features/workforce/services/workforceService";
import { clock } from "@/features/workforce/utils/workText";
import { isConfirmed, minutesUntilStart } from "@/features/workforce/utils/workPlanText";
import "@/features/workforce/styles/workforce.scss";

const DEADLINES: [string, string][] = [["15", "15 phút"], ["30", "30 phút"], ["60", "60 phút"]];

/** Bỏ dấu và đổi về chữ thường để gõ "nguyen" vẫn thấy "Nguyễn". */
const fold = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();

function warnings(a: PlanAvailability | undefined) {
  if (!a) return "";
  return [a.onLeave ? "Đã duyệt nghỉ ngày này" : "", a.checkedIn ? "Đã vào ca ở nơi khác" : a.place ? `Đã có việc ở ${a.place}` : ""].filter(Boolean).join(" · ");
}

/**
 * Mời thêm người vào kế hoạch: chọn trong danh sách nhân viên đang làm việc trong vùng, tìm theo tên, số điện thoại hoặc mã,
 * chọn hạn trả lời. Nghỉ phép đã duyệt hoặc đã có việc nơi khác chỉ cảnh báo, không chặn. Người đã được mời hoặc đã xác nhận
 * trong kế hoạch không hiện lại; người từ chối, hết hạn hoặc không thành công mời lại được.
 */
export function PlanInviteSheet({ plan, visible, onClose, onInvited }: {
  plan: WorkDayPlan;
  visible: boolean;
  onClose: () => void;
  onInvited: (plan: WorkDayPlan) => void;
}) {
  const { openSnackbar } = useSnackbar();
  const { busy, run } = useAction();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [deadline, setDeadline] = useState<string>("30");
  // Chỉ tải khi mở sheet lần đầu; màn chi tiết đặt `key` theo kế hoạch nên sheet không dùng lại cho kế hoạch khác.
  const [opened, setOpened] = useState(false);
  useEffect(() => { if (visible) setOpened(true); }, [visible]);

  const people = useLoad(async () => {
    if (!opened) return null;
    const employees = (await workLookups(plan.workDate)).employees;
    const warned = await planAvailability(plan.workDate, employees.map(e => e.id)).catch(() => [] as PlanAvailability[]);
    return { employees, warned: new Map(warned.map(a => [a.employeeId, a])) };
  }, [opened, plan.workDate]);

  const taken = useMemo(() => new Set((plan.members ?? []).filter(m => m.state === "Invited" || isConfirmed(m.state)).map(m => m.employeeId)), [plan.members]);
  const shown = useMemo(() => {
    const text = fold(query.trim());
    return (people.data?.employees ?? []).filter(e => !taken.has(e.id)
      && (!text || fold(`${e.name} ${e.phoneNumber ?? ""} ${e.code ?? ""}`).includes(text)));
  }, [people.data, taken, query]);

  // Máy chủ cắt hạn trả lời về giờ bắt đầu của kế hoạch; báo trước hạn thực để người phụ trách không chờ lâu hơn thực tế. Tính lại mỗi lần mở sheet.
  const limit = useMemo(() => (visible ? minutesUntilStart(plan, serverNow()) : null), [visible, plan]);
  const close = () => { if (!busy) onClose(); };
  const invite = async () => {
    const updated = await run(() => invitePlanMembers(plan.id, picked, Number(deadline) as DeadlineMinutes));
    if (!updated) return;
    openSnackbar({ text: `Đã mời ${picked.length} người. Họ trả lời qua điện thoại hoặc Zalo, bạn xác nhận thay trong danh sách.`, type: "success", duration: 5000 });
    setPicked([]);
    onInvited(updated);
    onClose();
  };

  return <Sheet visible={visible} onClose={close} autoHeight mask handler swipeToClose={!busy} title="Mời thêm người">
    <div className="sheet-form form workforce-sheet">
      <p className="form__hint">Chọn người cho ngày {date(plan.workDate)}. Cảnh báo nghỉ phép hoặc đã có việc chỉ để bạn cân nhắc, không chặn việc mời.</p>
      <Input size="large" label="Tìm người" placeholder="Tên, số điện thoại hoặc mã nhân viên" value={query} clearable disabled={busy} onChange={e => setQuery(e.target.value)} />
      <Chips options={DEADLINES} value={deadline} onChange={setDeadline} />
      {limit !== null && limit < Number(deadline)
        ? <p className="form__hint" role="status">{limit < 1
          ? `Kế hoạch sắp bắt đầu (${clock(plan.startsAt)}): hạn trả lời chỉ còn dưới 1 phút.`
          : `Hạn trả lời: ${limit} phút. Hạn không vượt giờ bắt đầu của kế hoạch (${clock(plan.startsAt)}), nên được rút ngắn từ ${deadline} phút. Quá hạn mà chưa trả lời, lời mời tự hết hạn.`}</p>
        : <p className="form__hint">Hạn trả lời: {deadline} phút. Quá hạn mà chưa trả lời, lời mời tự hết hạn.</p>}
      <Loadable data={people.data} error={people.error} reload={() => void people.reload()}>{() => shown.length
        ? <div className="crew-list crew-list--scroll">{shown.map(e => {
          const warning = warnings(people.data?.warned.get(e.id));
          return <label className="crew-choice" key={e.id}>
            <input type="checkbox" disabled={busy} checked={picked.includes(e.id)}
              onChange={event => setPicked(list => event.target.checked ? [...list, e.id] : list.filter(id => id !== e.id))} />
            <span>{e.name}<span className="form__hint"> · {[e.code, e.phoneNumber, warning].filter(Boolean).join(" · ")}</span></span>
          </label>;
        })}</div>
        : <p className="form__hint">{query.trim() ? "Không có ai khớp từ khóa." : "Không còn nhân viên nào để mời."}</p>}</Loadable>
      <div className="sheet-actions">
        <Button fullWidth size="large" disabled={busy || !picked.length} loading={busy} onClick={() => void invite()}>{picked.length ? `Mời ${picked.length} người` : "Chọn người để mời"}</Button>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={close}>Không, quay lại</Button>
      </div>
    </div>
  </Sheet>;
}
