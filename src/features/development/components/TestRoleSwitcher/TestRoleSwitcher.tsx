import type { TestRole, TestRoleAvailability } from "@/features/development/models/TestRole";
import { useEffect, useState } from "react";
import { Button, Select, useNavigate } from "zmp-ui";
import FormError from "@/components/FormError/FormError";
import { errorText } from "@/utils/errorText";
import { switchTestRole, testRoleAvailability } from "@/features/development/services/testRoleService";

const LABEL: Record<TestRole, string> = {
  Owner: "Chủ HTX", ZoneManager: "Quản lý vùng", Employee: "Nhân viên", Trader: "Thương lái",
};

/** Chỉ có trong bản dev; backend còn kiểm tra Development, bật công cụ và đúng tài khoản Zalo được cho phép. */
export default function TestRoleSwitcher() {
  if (!import.meta.env.DEV) return null;
  return <Switcher />;
}

function Switcher() {
  const [available, setAvailable] = useState<TestRoleAvailability | null>(null);
  const [role, setRole] = useState<TestRole>("Owner");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    void testRoleAvailability().then(value => {
      if (active) { setAvailable(value); setRole(value.currentRole); }
    }).catch(() => { /* Tài khoản khác hoặc server tắt công cụ: không hiện bộ chuyển vai trò. */ });
    return () => { active = false; };
  }, []);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true); setError("");
    try {
      await action();
      navigate("/", { replace: true, animate: false });
    } catch (e) {
      setError(e instanceof Error && !("status" in e) ? e.message : errorText(e));
    } finally { setBusy(false); }
  };

  if (!available) return null;
  const change = () => {
    if (busy || role === available.currentRole) return;
    void run(() => switchTestRole(role));
  };

  return <section className="card form">
    <h2 className="block__title">Thử vai trò · bản dev</h2>
    <p className="form__hint">Một tài khoản Zalo thử được nhiều vai trò. Đang là: {LABEL[available.currentRole]}.</p>
    <Select label="Vai trò muốn thử" value={role} disabled={busy} onChange={value => setRole(value as TestRole)} closeOnSelect>
      {available.roles.map(value => <Select.Option key={value} value={value} title={LABEL[value]} />)}
    </Select>
    <FormError text={error} />
    <Button fullWidth size="large" disabled={busy || role === available.currentRole} loading={busy} onClick={change}>Chuyển sang {LABEL[role]}</Button>
    <p className="form__hint">Hồ sơ thật của bạn được giữ nguyên. Các màn ghi "dữ liệu mẫu" chưa nối máy chủ.</p>
  </section>;
}
