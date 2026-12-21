import type { AttendanceRoundingUnit, AttendanceSettingsVersion, AttendanceTier } from "@/features/workforce/models/Attendance";
import type { JobPlanKind } from "@/features/workforce/models/Job";
import { useEffect, useState } from "react";
import { Button, Input, Select } from "zmp-ui";
import FormError from "@/components/FormError/FormError";
import DateField from "@/components/DateField/DateField";
import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import WorkforceGate from "@/features/workforce/components/WorkforceGate/WorkforceGate";
import NativePicker from "@/features/workforce/components/NativePicker/NativePicker";
import { useLoad } from "@/hooks/useLoad";
import { isApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";
import { date, money, parseNumber, todayIso } from "@/utils/format";
import { addJobType, attendanceSettings, jobTypes, saveAttendanceSettings } from "@/features/workforce/services/workforceService";
import { congText, DEFAULT_SHIFT_MINUTES, durationText, roundedShiftTiers, shiftsFor, tiersName } from "@/features/workforce/utils/attendanceTiers";
import "@/features/workforce/styles/workforce.scss";

const ROUNDING: [AttendanceRoundingUnit, string][] = [["None", "Không làm tròn"], ["Minutes15", "15 phút"], ["Minutes30", "30 phút"], ["Hour1", "1 giờ"]];
const JOB_IN_USE = 101;
/** Backend nhận tiền công là số nguyên từ 1 tới mức này (`JobTypeFields`). */
const MAX_RATE = 999_999_999;
const isRate = (value: number | null): value is number => value !== null && Number.isInteger(value) && value > 0 && value <= MAX_RATE;
const PLAN_KINDS: [JobPlanKind, string][] = [["Harvest", "Kế hoạch thu hoạch"], ["Nursery", "Kế hoạch ươm giống"], ["Seeding", "Kế hoạch thả giống"]];
const planKindText = (kind: JobPlanKind) => PLAN_KINDS.find(k => k[0] === kind)?.[1] ?? kind;
const roundingText = (unit: AttendanceRoundingUnit) => unit === "None" ? "Không làm tròn" : `Làm tròn xuống ${ROUNDING.find(r => r[0] === unit)?.[1] ?? unit}`;
const breakText = (v: Pick<AttendanceSettingsVersion, "breakStart" | "breakEnd">) =>
  v.breakStart ? `Nghỉ ${v.breakStart.slice(0, 5)} – ${v.breakEnd?.slice(0, 5) ?? "—"}` : "Không trừ giờ nghỉ";
/** Các mức của bảng quy đổi, mỗi mức một dòng: khoảng giờ làm trong ngày và số công. */
const tierFacts = (tiers: AttendanceTier[]): [string, string][] =>
  tiers.map(t => [t.toMinutes === null ? `Từ ${durationText(t.fromMinutes)} trở lên` : `${durationText(t.fromMinutes)} đến dưới ${durationText(t.toMinutes)}`, congText(t.shifts)]);
/** Vài ngày làm mẫu để Chủ HTX thấy bảng tính ra bao nhiêu công. */
const EXAMPLE_MINUTES = [120, 270, 420, 450, 480];
const exampleText = (tiers: AttendanceTier[]) =>
  "Ví dụ: " + EXAMPLE_MINUTES.map(m => `làm ${durationText(m)} được ${congText(shiftsFor(tiers, m))}`).join("; ") + ".";

export default function SettingsPage() { return <WorkforceGate mode="owner"><SettingsContent /></WorkforceGate>; }

/**
 * Cài đặt chấm công (LABOR-15, chỉ Chủ HTX): giờ nghỉ và đơn vị làm tròn từ một ngày, các phiên bản cũ được giữ. Loại việc
 * (LABOR-11.1): xem danh sách và thêm loại việc mới cùng tiền công mỗi giờ đầu tiên.
 */
function SettingsContent() {
  const settings = useLoad(attendanceSettings, []);
  const jobs = useLoad(jobTypes, []);
  const [name, setName] = useState("");
  const [rate, setRate] = useState("");
  const [shiftRate, setShiftRate] = useState("");
  const [planKind, setPlanKind] = useState<JobPlanKind | "">("");
  const [rateFrom, setRateFrom] = useState(todayIso);
  const [effective, setEffective] = useState(todayIso);
  const [breakFrom, setBreakFrom] = useState("");
  const [breakTo, setBreakTo] = useState("");
  const [round, setRound] = useState<AttendanceRoundingUnit>("None");
  // Bảng quy đổi mới Chủ HTX vừa điền; null là giữ bảng đang áp dụng (không gửi `tiers`).
  const [tiers, setTiers] = useState<AttendanceTier[] | null>(null);
  const [shiftHours, setShiftHours] = useState(String(DEFAULT_SHIFT_MINUTES / 60));
  const [prefilled, setPrefilled] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [place, setPlace] = useState<"job" | "settings">("job");
  // Điền sẵn cài đặt đang áp dụng một lần, để Chủ HTX chỉ sửa phần cần đổi.
  useEffect(() => {
    const current = settings.data?.current;
    if (!current || prefilled) return;
    setPrefilled(true);
    setBreakFrom(current.breakStart?.slice(0, 5) ?? ""); setBreakTo(current.breakEnd?.slice(0, 5) ?? ""); setRound(current.roundingUnit);
  }, [settings.data, prefilled]);

  const fail = (where: "job" | "settings", text: string) => { setPlace(where); setSuccess(""); setError(text); };
  const run = async (where: "job" | "settings", message: string, fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setPlace(where); setError(""); setSuccess("");
    try { await fn(); setSuccess(message); await Promise.all([settings.reload(), jobs.reload()]); }
    catch (e) {
      // MSG-GEN-02 (mã cũ MSG03): tên loại việc đã có, không phân biệt chữ hoa, chữ thường (BR-LABOR-12).
      const taken = where === "job" && (isApiError(e, "MSG03") || isApiError(e, "MSG-GEN-02"));
      // Mỗi loại kế hoạch chỉ có một loại việc đang dùng: backend trả cùng mã, kèm trường PlanKind.
      setError(!taken ? errorText(e) : e.details.field === "PlanKind" ? "Đã có loại việc khác đang dùng cho loại kế hoạch này." : "Đã có loại việc trùng tên này.");
      if (isApiError(e, "MSG06")) void settings.reload();
    } finally { setBusy(false); }
  };
  /** Kết quả hiện ngay dưới nút vừa bấm, không nằm cuối trang nơi người dùng không nhìn thấy. */
  const result = (where: "job" | "settings") => place === where && <><FormError text={error} />{success && <p className="status-note" role="status">{success}</p>}</>;
  const addJob = () => {
    const hourly = parseNumber(rate);
    if (!name.trim() || !isRate(hourly) || !rateFrom) {
      fail("job", "Nhập tên loại việc, tiền công mỗi giờ (số nguyên lớn hơn 0) và ngày áp dụng.");
      return;
    }
    const shift = shiftRate.trim() ? parseNumber(shiftRate) : undefined;
    if (shift !== undefined && !isRate(shift)) { fail("job", "Tiền công mỗi công phải là số nguyên lớn hơn 0, hoặc để trống."); return; }
    void run("job", "Đã thêm loại việc.", async () => { 
      await addJobType({ name: name.trim(), hourlyRate: hourly, effectiveFrom: rateFrom, ...(shift !== undefined ? { shiftRate: shift } : {}), ...(planKind ? { planKind } : {}) });
      setName(""); setRate(""); setShiftRate(""); setPlanKind("");
    });
  };
  // Hỏi lại (MSG-LABOR-35) trước khi lưu; server kiểm tra giờ nghỉ, ngày áp dụng và kỳ lương đã chốt.
  const ask = () => {
    if (!effective) { fail("settings", "Chọn ngày áp dụng."); return; }
    if (!!breakFrom !== !!breakTo || (breakFrom && breakTo <= breakFrom)) { fail("settings", "Chọn cả giờ bắt đầu nghỉ và giờ hết nghỉ (giờ hết nghỉ sau giờ bắt đầu), hoặc để trống cả hai."); return; }
    setError(""); setSuccess(""); setAsking(true);
  };
  /** Điền bảng tròn theo ca: mỗi ca dài số giờ đã nhập, lẻ từ nửa ca trở lên tính thêm một ca (chốt 09/12/2026). */
  const fillRounded = () => {
    const hours = parseNumber(shiftHours);
    if (hours === null || hours < 1 || hours > 12) { fail("settings", "Nhập độ dài một ca từ 1 đến 12 giờ."); return; }
    setError(""); setSuccess("");
    setTiers(roundedShiftTiers(Math.round(hours * 60)));
  };
  const save = () => {
    const rowVersion = settings.data?.rowVersion;
    setAsking(false);
    if (!rowVersion) return;
    void run("settings", "Đã lưu cài đặt chấm công.", async () => {
      await saveAttendanceSettings({ breakStart: breakFrom || null, breakEnd: breakTo || null, roundingUnit: round, effectiveFrom: effective, rowVersion, ...(tiers ? { tiers } : {}) });
      setTiers(null);
    });
  };

  return <ManagePage title="Cài đặt chấm công">
    <Section title="Loại công việc"><div className="workforce-cards">
      <Loadable data={jobs.data} error={jobs.error} reload={() => void jobs.reload()}>{data => data.items.length ? <>
        <Rows>{data.items.map(j => {
          const shown = j.currentRate ?? j.otherRates[0] ?? null;
          const shift = j.currentShiftRate ?? j.otherShiftRates?.[0] ?? null;
          const hourlyText = shown ? `${money(shown.hourlyRate)} mỗi giờ, ${j.currentRate ? "từ" : "sẽ áp dụng từ"} ${date(shown.effectiveFrom)}` : "Chưa có tiền công";
          const shiftText = shift ? `${money(shift.shiftRate)} mỗi công, ${j.currentShiftRate ? "từ" : "sẽ áp dụng từ"} ${date(shift.effectiveFrom)}` : null;
          return <Row key={j.id} title={j.name}
            meta={[hourlyText, shiftText, j.planKind ? planKindText(j.planKind) : null].filter(Boolean).join(" · ")}
            badge={<Badge text={j.statusId === JOB_IN_USE ? "Đang dùng" : "Ngừng dùng"} tone={j.statusId === JOB_IN_USE ? "success" : "neutral"} />} />;
        })}</Rows>
        {data.total > data.items.length && <p className="form__hint">Đang hiện {data.items.length} trên {data.total} loại việc.</p>}
      </> : <Empty title="Chưa có loại việc" />}</Loadable>
      <div className="card form">
        <Input label="Tên loại việc mới (bắt buộc)" value={name} disabled={busy} maxLength={100} onChange={e => setName(e.target.value)} />
        <Input label="Tiền công mỗi giờ, đồng (bắt buộc)" placeholder="Ví dụ: 40.000" inputMode="numeric" value={rate} disabled={busy} maxLength={15} onChange={e => setRate(e.target.value)} />
        <Input label="Tiền công mỗi công, đồng (không bắt buộc)" placeholder="Ví dụ: 150.000" inputMode="numeric" value={shiftRate} disabled={busy} maxLength={15} onChange={e => setShiftRate(e.target.value)} />
        <Select label="Dùng cho kế hoạch" value={planKind || "none"} disabled={busy} onChange={v => setPlanKind(v === "none" ? "" : String(v) as JobPlanKind)} closeOnSelect>
          <Select.Option value="none" title="Việc khác, không gắn kế hoạch" />
          {PLAN_KINDS.map(([value, title]) => <Select.Option key={value} value={value} title={title} />)}
        </Select>
        <DateField label="Áp dụng tiền công từ ngày (bắt buộc)" value={rateFrom} onChange={setRateFrom} />
        <Button size="large" fullWidth disabled={busy} loading={busy && place === "job"} onClick={addJob}>Thêm loại việc</Button>
        {result("job")}
      </div>
    </div></Section>
    <Section title="Giờ nghỉ, làm tròn và quy đổi công"><div className="workforce-cards">
      <p className="form__hint">Mặc định không trừ giờ nghỉ, không làm tròn. Giờ được cộng theo từng loại việc rồi làm tròn xuống một lần trong ngày, sau đó đổi ra công theo bảng quy đổi. Phiên bản cũ được giữ lại.</p>
      <Loadable data={settings.data} error={settings.error} reload={() => void settings.reload()}>{data => <>
        <div className="card form"><Facts items={[
          ["Đang áp dụng", data.current.effectiveFrom ? "Từ " + date(data.current.effectiveFrom) : "Từ khi bắt đầu dùng hệ thống"],
          ["Giờ nghỉ", breakText(data.current)],
          ["Làm tròn", roundingText(data.current.roundingUnit)],
          ["Quy đổi ra công", tiersName(data.current.tiers)],
        ]} /></div>
        <div className="card form">
          <DateField label="Áp dụng từ ngày" value={effective} onChange={setEffective} />
          <NativePicker label="Nghỉ từ (để trống nếu không nghỉ)" type="time" hint="Bấm vào ô để chọn giờ." value={breakFrom} disabled={busy} onChange={setBreakFrom} />
          <NativePicker label="Nghỉ đến (để trống nếu không nghỉ)" type="time" hint="Bấm vào ô để chọn giờ." value={breakTo} disabled={busy} onChange={setBreakTo} />
          <Select label="Đơn vị làm tròn xuống" value={round} onChange={v => setRound(String(v) as AttendanceRoundingUnit)} closeOnSelect>
            {ROUNDING.map(([value, title]) => <Select.Option key={value} value={value} title={title} />)}
          </Select>
          <h3 className="block__title">Quy đổi giờ làm ra công</h3>
          <p className="form__hint">{tiers ? `Bảng mới (${tiersName(tiers)}), chưa lưu:` : `Bảng đang áp dụng (${tiersName(data.current.tiers)}):`} giờ làm của mỗi người trong một ngày rơi vào mức nào thì được số công của mức đó.</p>
          <Facts items={tierFacts(tiers ?? data.current.tiers)} />
          <p className="form__hint">{exampleText(tiers ?? data.current.tiers)}</p>
          <Input label="Một ca dài (giờ)" inputMode="decimal" value={shiftHours} disabled={busy} maxLength={4} onChange={e => setShiftHours(e.target.value)} />
          <p className="form__hint">Bảng tròn theo ca: phần lẻ từ nửa ca trở lên tính thêm một ca, dưới nửa ca thì bỏ. Ví dụ ca 3 giờ: làm 7 giờ 30 phút (2,5 ca) được 3 công, làm 7 giờ được 2 công.</p>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={fillRounded}>Điền bảng tròn theo ca</Button>
          {tiers && <Button fullWidth size="large" variant="tertiary" disabled={busy} onClick={() => setTiers(null)}>Giữ bảng đang áp dụng</Button>}
          <Button fullWidth size="large" disabled={busy} loading={busy && place === "settings"} onClick={ask}>Lưu cài đặt</Button>
          {result("settings")}
        </div>
        {data.versions.length ? <Rows>{data.versions.map(v => <Row key={v.effectiveFrom ?? "setup"} title={v.effectiveFrom ? "Từ " + date(v.effectiveFrom) : "Lúc bắt đầu dùng hệ thống"}
          meta={`${breakText(v)} · ${roundingText(v.roundingUnit)} · ${tiersName(v.tiers)}`}
          badge={v.effectiveFrom && v.effectiveFrom > todayIso() ? <Badge text="Sắp áp dụng" tone="warning" />
            : v.effectiveFrom === data.current.effectiveFrom ? <Badge text="Đang áp dụng" tone="success" /> : undefined} />)}</Rows>
          : <Empty title="Chưa lưu phiên bản cài đặt nào" />}
      </>}</Loadable>
    </div></Section>
    <ConfirmSheet visible={asking} title="Lưu cài đặt chấm công?"
      message={<p>Từ ngày {date(effective)}: {breakText({ breakStart: breakFrom || null, breakEnd: breakTo || null })}, {roundingText(round).toLowerCase()}{tiers ? `, quy đổi ra công theo bảng mới (${tiersName(tiers).toLowerCase()})` : ""}. Giờ công từ ngày này tính theo cài đặt mới; nếu ngày này đã có cài đặt thì cài đặt đó được thay.</p>}
      confirmText="Lưu cài đặt" cancelText="Không, quay lại"
      onClose={() => setAsking(false)} onConfirm={save} />
  </ManagePage>;
}
