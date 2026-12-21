import type { EmploymentChanged } from "@/features/organization/models/Employee";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, Sheet, useNavigate, useParams } from "zmp-ui";

import { Actions } from "@/components/Actions/Actions";
import { Badge } from "@/components/Badge/Badge";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { date, todayIso } from "@/utils/format";
import { statusLabel } from "@/utils/labels";
import { endEmployment, getEmployee, reinstateEmployee } from "@/features/organization/services/organizationService";

import DateField from "@/components/DateField/DateField";

const FOLLOW_UP: Record<string, string> = {
  "review-lock": "Nhân viên đã nghỉ nhưng tài khoản vẫn đang hoạt động. Mở tài khoản để khóa nếu người này không còn dùng app.",
  "review-access": "Nhân viên đã làm lại. Mở tài khoản để kiểm tra mở khóa và quyền theo vùng.",
};

/** Hồ sơ một nhân viên: thông tin, vùng làm việc, tài khoản đã gắn; cho nghỉ việc hoặc nhận lại. */
function EmployeeDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const canOpenAccount = !!useAtomValue(permissionsAtom)?.isCooperativeOwner;
  const { data, error, reload, setData } = useLoad(() => getEmployee(id), [id]);
  const { busy, run } = useAction();
  const [ending, setEnding] = useState(false);
  const [endDate, setEndDate] = useState(todayIso());
  const [reinstating, setReinstating] = useState(false);
  // Sau khi cho nghỉ hoặc nhận lại, nhắc Chủ HTX xem lại tài khoản gắn với hồ sơ (backend không tự khóa hay mở).
  const [followUp, setFollowUp] = useState<{ action: string; accountId: string } | null>(null);

  const applyChange = (result: EmploymentChanged | undefined, action: "review-lock" | "review-access") => {
    if (!result) return false;
    setData(result.employee);
    const account = result.employee.account;
    setFollowUp(account ? { action, accountId: account.id } : null);
    return true;
  };

  const end = async () => {
    if (!data) return;
    if (applyChange(await run(() => endEmployment(id, endDate, data.rowVersion), `Đã cho ${data.fullName} nghỉ việc.`), "review-lock")) setEnding(false);
  };

  const reinstate = async () => {
    if (!data) return;
    if (applyChange(await run(() => reinstateEmployee(id, data.rowVersion), `Đã nhận lại ${data.fullName}.`), "review-access")) setReinstating(false);
  };

  const left = data?.status === "Left";

  return (
    <ManagePage
      title="Nhân viên"
      footer={
        // Chỉ ai được quản lý hồ sơ này (Chủ HTX, quyền mọi vùng hoặc cùng vùng) mới sửa, cho nghỉ hay nhận lại được.
        data?.canMaintain &&
        (left ? (
          <Button fullWidth size="large" onClick={() => setReinstating(true)}>
            Nhận lại
          </Button>
        ) : (
          <Button fullWidth size="large" onClick={() => navigate(`/manage/employees/${id}/edit`)}>
            Sửa hồ sơ
          </Button>
        ))
      }
    >
      <Loadable data={data} error={error} reload={() => void reload()}>
        {(e) => {
          const status = statusLabel(e.status);
          const bank = e.bankAccount;
          return (
            <>
              <div className="card">
                <p className="request__name">{e.fullName}</p>
                <p className="row__badges">
                  <Badge text={status.text} tone={status.tone} />
                </p>
              </div>
              {canOpenAccount && followUp && FOLLOW_UP[followUp.action] && (
                <div className="card form">
                  <p className="form__intro">{FOLLOW_UP[followUp.action]}</p>
                  <Button fullWidth size="large" variant="secondary" onClick={() => navigate(`/manage/accounts/${followUp.accountId}`)}>
                    Mở tài khoản
                  </Button>
                </div>
              )}
              <Section title="Thông tin">
                <Facts
                  items={[
                    ["Mã nhân viên", e.code],
                    ["Loại", e.employeeType === "Staff" ? "Nhân viên" : e.employeeType === "SeasonalWorker" ? "Lao động thời vụ" : null],
                    ["Loại việc", e.jobTypes.map((j) => j.name).join(", ") || null],
                    ["Số điện thoại", e.phoneNumber],
                    ["Ngày sinh", e.birthday ? date(e.birthday) : null],
                    ["Giới tính", e.gender ? { Male: "Nam", Female: "Nữ", Other: "Khác" }[e.gender] : null],
                    ["Số CCCD", e.idNumber],
                    ["Ngày vào làm", e.startDate ? date(e.startDate) : null],
                    ["Địa chỉ", e.address],
                    ["Khu vực", [e.ward, e.area].filter(Boolean).join(", ")],
                    ["Vùng làm việc", e.workingZones.map((z) => z.name ?? z.code).join(", ") || "Chưa gán vùng"],
                    ["Ngày làm việc cuối cùng", e.lastWorkingDay ? date(e.lastWorkingDay) : null],
                    ["Thông tin khác", e.otherInformation],
                    ["Ghi chú", e.notes],
                  ]}
                />
              </Section>
              {bank && (bank.bankName || bank.accountNumber) && (
                <Section title="Tài khoản ngân hàng">
                  <Facts
                    items={[
                      ["Ngân hàng", bank.bankName],
                      ["Số tài khoản", bank.accountNumber],
                      ["Chủ tài khoản", bank.accountHolderName],
                    ]}
                  />
                </Section>
              )}
              <Section title="Tài khoản đăng nhập">
                {e.account ? (
                  <Rows>
                    <Row title={e.account.displayName ?? e.account.username} meta={e.account.username} badge={<Badge {...statusLabel(e.account.status)} />}
                      onClick={canOpenAccount ? () => navigate(`/manage/accounts/${e.account!.id}`) : undefined} />
                  </Rows>
                ) : (
                  <p className="form__hint">Chưa có tài khoản. Tạo tài khoản cho nhân viên trên trang web của HTX Thủy Sản Trung Nam.</p>
                )}
              </Section>
              {e.canMaintain && (
                <Actions>
                  {left ? (
                    <Button size="large" variant="secondary" onClick={() => navigate(`/manage/employees/${id}/edit`)}>
                      Sửa hồ sơ
                    </Button>
                  ) : (
                    <Button size="large" variant="secondary" type="danger" onClick={() => setEnding(true)}>
                      Cho nghỉ việc
                    </Button>
                  )}
                </Actions>
              )}
            </>
          );
        }}
      </Loadable>

      <Sheet visible={ending} onClose={() => setEnding(false)} autoHeight mask handler swipeToClose title="Cho nghỉ việc">
        <div className="sheet-form form">
          <p className="form__intro">Nhân viên chuyển sang “Đã nghỉ” từ ngày sau ngày làm việc cuối cùng. Tài khoản đăng nhập (nếu có) không tự khóa; app sẽ nhắc bạn xem lại.</p>
          <DateField label="Ngày làm việc cuối cùng" value={endDate} onChange={setEndDate} disabled={busy} />
          <div className="sheet-actions">
            <Button fullWidth size="large" type="danger" loading={busy} disabled={busy} onClick={() => void end()}>
              Xác nhận nghỉ việc
            </Button>
            <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setEnding(false)}>
              Không, quay lại
            </Button>
          </div>
        </div>
      </Sheet>

      <ConfirmSheet
        visible={reinstating}
        title="Nhận lại nhân viên"
        message={data ? `${data.fullName} sẽ chuyển lại sang “Đang làm”.` : ""}
        confirmText="Nhận lại"
        busy={busy}
        onClose={() => setReinstating(false)}
        onConfirm={() => void reinstate()}
      />
    </ManagePage>
  );
}

export default EmployeeDetailPage;
