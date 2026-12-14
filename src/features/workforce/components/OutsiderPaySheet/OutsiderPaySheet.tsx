import type { PlanOutsider, WorkDayPlan } from "@/features/workforce/models/WorkDayPlan";
import { useEffect, useState } from "react";
import { Button, Input, Select, Sheet } from "zmp-ui";
import { Chips } from "@/components/Chips/Chips";
import { listBankCashAccounts } from "@/features/finance/services/bankAccountService";
import { payPlanOutsider } from "@/features/workforce/services/workDayPlanService";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { isApiError } from "@/services/errors";
import { money } from "@/utils/format";
import "@/features/workforce/styles/workforce.scss";

type Method = "Cash" | "BankTransfer";
const METHODS: [Method, string][] = [["Cash", "Tiền mặt"], ["BankTransfer", "Chuyển khoản"]];

/** Tài khoản của Sổ quỹ để ghi tiền ra; người không đọc được Sổ quỹ (403) vẫn ghi trả tiền được, chỉ không chọn tài khoản. */
async function accounts() {
  try {
    return await listBankCashAccounts();
  } catch (e) {
    if (isApiError(e) && e.status === 403) return [];
    throw e;
  }
}

/**
 * Ghi đã trả tiền công cho người thuê ngoài: máy chủ lập một phiếu chi đúng thành tiền của dòng, người chi là người đang dùng app, giờ chi là
 * lúc bấm. App chỉ ghi nhận việc HTX đã trả tiền, không chuyển tiền.
 */
export function OutsiderPaySheet({ planId, outsider, onClose, onPaid }: {
  planId: string; outsider: PlanOutsider | null; onClose: () => void; onPaid: (plan: WorkDayPlan) => void;
}) {
  const { busy, run } = useAction();
  const [method, setMethod] = useState<Method>("Cash");
  const [account, setAccount] = useState("");
  const [note, setNote] = useState("");
  const banks = useLoad(() => (outsider && method === "BankTransfer" ? accounts() : Promise.resolve([])), [outsider?.id, method]);
  useEffect(() => { setMethod("Cash"); setAccount(""); setNote(outsider?.note ?? ""); }, [outsider]);
  const chosen = account || banks.data?.[0]?.id || null;

  const pay = async () => {
    if (!outsider) return;
    const updated = await run(() => payPlanOutsider(planId, outsider.id, { method, cashAccountId: method === "BankTransfer" ? chosen : null, note: note.trim() || null }),
      "Đã ghi trả tiền và lập phiếu chi.");
    if (updated) onPaid(updated);
  };

  return <Sheet visible={outsider !== null} onClose={() => { if (!busy) onClose(); }} autoHeight mask handler title="Trả tiền người thuê ngoài">
    {outsider && <div className="sheet-form form workforce-sheet">
      <p className="form__intro">Trả {money(outsider.amount)} cho {outsider.people} người{outsider.payeeName ? ` (người nhận: ${outsider.payeeName})` : ""}. Phiếu chi được lập ngay trong Sổ quỹ; dòng này sau đó không sửa hay xóa được.</p>
      <Chips options={METHODS} value={method} onChange={setMethod} />
      {method === "BankTransfer" && !!banks.data?.length && <Select label="Tài khoản của HTX" value={chosen ?? ""} disabled={busy} closeOnSelect onChange={v => setAccount(String(v))}>
        {banks.data.map(a => <Select.Option key={a.id} value={a.id} title={`${a.providerName} · ${a.accountNumber}`} />)}
      </Select>}
      <Input.TextArea label="Ghi chú (không bắt buộc)" value={note} maxLength={500} disabled={busy} onChange={e => setNote(e.target.value)} />
      <div className="sheet-actions">
        <Button fullWidth size="large" loading={busy} disabled={busy || method === "BankTransfer" && banks.data === null} onClick={() => void pay()}>Đã trả {money(outsider.amount)}</Button>
        <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Không, quay lại</Button>
      </div>
    </div>}
  </Sheet>;
}
