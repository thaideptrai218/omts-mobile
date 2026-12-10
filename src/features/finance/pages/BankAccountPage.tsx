import type { CashAccount, ReceivingBankAccountView } from "@/features/finance/models/ReceivingBankAccount";
import { useState } from "react";
import { Button, Select, useSnackbar } from "zmp-ui";

import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { MESSAGES } from "@/constants/messages";
import { getReceivingBankAccount, listBankCashAccounts, saveReceivingBankAccount } from "@/features/finance/services/bankAccountService";
import { useLoad } from "@/hooks/useLoad";
import { ApiError, isApiError } from "@/services/errors";
import { errorText } from "@/utils/errorText";
import { dateTime } from "@/utils/format";
import "@/features/finance/styles/finance.scss";

/** Câu hỏi MSG-DEBT-01 (DEBT-01 bước 5) viết bằng tiếng Việt từ các tham số máy chủ gửi kèm. */
function accountQuestion(error: ApiError) {
  const d = error.details;
  const old = typeof d.oldCodesCount === "number" && d.oldCodesCount > 0
    ? `${d.oldCodesCount} hóa đơn chưa trả đã gửi mã VietQR của tài khoản cũ; tiền chuyển bằng các mã đó sẽ không được ghi nhận tự động. `
    : "";
  return `${old}Dùng tài khoản ${String(d.accountNumber ?? "")} tại ${String(d.bankName ?? "")} (${String(d.accountHolder ?? "")}) để nhận tiền VietQR của các hóa đơn bán?`;
}

/** Chỉ tài khoản ngân hàng đang dùng và có ngân hàng trong danh sách VietQR mới nhận được tiền VietQR. */
const choosable = (accounts: CashAccount[]) => accounts.filter((a) => a.kind === "Bank" && a.isActive && !!a.bankBin);
const accountText = (a: CashAccount) => `${a.providerName} · ${a.accountNumber} · ${a.holderName}`;

/**
 * Tài khoản ngân hàng nhận tiền của HTX (DEBT-01, `/manage/bank-account`, chỉ Chủ HTX): mã VietQR của hóa đơn bán chuyển
 * tiền vào tài khoản này. Tài khoản được chọn trong các tài khoản ngân hàng của Sổ quỹ (thêm, sửa ở Sổ quỹ trên bản web).
 * Lưu thì máy chủ hỏi dịch vụ báo nhận tiền có chấp nhận tài khoản không (MSG-DEBT-02 khi không), rồi hỏi lại người dùng
 * (MSG-DEBT-01) trước khi đổi. Màn này không hiện mã QR nào.
 */
export default function BankAccountPage() {
  const { data, error, reload, setData } = useLoad(async () => {
    const [view, accounts] = await Promise.all([getReceivingBankAccount(), listBankCashAccounts()]);
    return { view, accounts: choosable(accounts) };
  }, []);
  const [editing, setEditing] = useState(false);

  const footer = data && !editing ? (
    <Button fullWidth size="large" onClick={() => setEditing(true)}>
      {data.view.account ? "Đổi tài khoản nhận tiền" : "Đặt tài khoản nhận tiền"}
    </Button>
  ) : undefined;

  return (
    <ManagePage title="Tài khoản nhận tiền" footer={footer} onBack={editing ? () => setEditing(false) : undefined}>
      <Loadable data={data} error={error} reload={() => void reload()}>
        {({ view, accounts }) => (
          <>
            <CurrentAccount view={view} />
            {editing && (
              <AccountForm
                view={view}
                accounts={accounts}
                onCancel={() => setEditing(false)}
                onStale={() => void reload()}
                onSaved={(next) => {
                  setData({ view: next, accounts });
                  setEditing(false);
                }}
              />
            )}
          </>
        )}
      </Loadable>
    </ManagePage>
  );
}

function CurrentAccount({ view }: { view: ReceivingBankAccountView }) {
  const account = view.account;
  if (!account) {
    return <Empty icon="zi-info-circle" title="Chưa đặt tài khoản nhận tiền" text="Chưa có tài khoản thì hóa đơn bán chưa tạo được mã VietQR để thương lái chuyển khoản." />;
  }
  return (
    <Section title="Tài khoản đang dùng">
      <Facts
        items={[
          ["Ngân hàng", account.bankName],
          ["Số tài khoản", account.accountNumber],
          ["Chủ tài khoản", account.accountHolderName],
          ["Dịch vụ báo nhận tiền chấp nhận lúc", dateTime(account.acceptedAt)],
        ]}
      />
    </Section>
  );
}

function AccountForm({
  view,
  accounts,
  onCancel,
  onStale,
  onSaved,
}: {
  view: ReceivingBankAccountView;
  accounts: CashAccount[];
  onCancel: () => void;
  onStale: () => void;
  onSaved: (view: ReceivingBankAccountView) => void;
}) {
  const { openSnackbar } = useSnackbar();
  // Chọn sẵn tài khoản đang nhận tiền nếu nó còn trong danh sách chọn được.
  const [picked, setPicked] = useState(() => accounts.find((a) => a.id === view.account?.cashAccountId)?.id ?? "");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (accounts.length === 0) {
    return (
      <Section title={view.account ? "Đổi tài khoản" : "Đặt tài khoản"}>
        <Empty
          icon="zi-info-circle"
          title="Chưa có tài khoản ngân hàng trong Sổ quỹ"
          text="Tài khoản nhận tiền được chọn trong các tài khoản ngân hàng đang dùng của Sổ quỹ. Hãy thêm tài khoản ở thiết lập Sổ quỹ trên bản web, rồi quay lại đây để chọn."
          action={
            <Button fullWidth size="large" variant="secondary" onClick={onCancel}>
              Quay lại
            </Button>
          }
        />
      </Section>
    );
  }

  /** Lần đầu gửi không có `confirmAccount` để máy chủ kiểm tra và hỏi lại; trả lời Có thì gửi lại kèm cờ. */
  const send = async (confirmAccount: boolean) => {
    if (!picked) {
      setError(MESSAGES.MSG01("Tài khoản nhận tiền"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await saveReceivingBankAccount({ cashAccountId: picked, confirmAccount, rowVersion: view.rowVersion });
      setQuestion("");
      openSnackbar({ text: "Đã lưu tài khoản nhận tiền.", type: "success", duration: 4000 });
      onSaved(saved.receivingBankAccount);
    } catch (err) {
      setQuestion("");
      if (err instanceof ApiError && err.status === 409 && err.details.confirmFlag === "confirmAccount") {
        setQuestion(accountQuestion(err));
        return;
      }
      setError(errorText(err));
      // Người khác vừa lưu (MSG06): tải lại để thấy tài khoản mới và lấy phiên bản mới.
      if (isApiError(err, "MSG06")) onStale();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={view.account ? "Đổi tài khoản" : "Đặt tài khoản"}>
      <div className="form card">
        <Select
          label="Tài khoản nhận tiền (bắt buộc)"
          placeholder="Chọn tài khoản ngân hàng"
          value={picked || undefined}
          onChange={(v) => {
            setPicked(String(v ?? ""));
            setError("");
          }}
          closeOnSelect
          disabled={busy}
        >
          {accounts.map((a) => (
            <Select.Option key={a.id} value={a.id} title={accountText(a)} />
          ))}
        </Select>
        <p className="form__hint">
          Tài khoản ngân hàng chỉ thêm và sửa ở Sổ quỹ trên bản web. Khi lưu, hệ thống hỏi dịch vụ báo nhận tiền có nhận tài khoản này không. Việc này có thể mất vài giây.
        </p>
        <FormError text={error} />
        <div className="action-row">
          <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void send(false)}>
            Kiểm tra và lưu
          </Button>
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onCancel}>
            Thôi, không đổi
          </Button>
        </div>
      </div>
      <ConfirmSheet
        visible={question !== ""}
        title="Dùng tài khoản này?"
        message={question}
        confirmText="Có, dùng tài khoản này"
        busy={busy}
        onClose={() => setQuestion("")}
        onConfirm={() => void send(true)}
      />
    </Section>
  );
}
