/** Tài khoản nhận tiền của HTX; `cashAccountId` là tài khoản ngân hàng của Sổ quỹ đang được chọn, `bankName` là tên ngắn của ngân hàng. */
export type ReceivingBankAccountDetails = {
  cashAccountId: string;
  bankBin: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  acceptedAt: string;
};

/** `GET api/cooperative/receiving-bank-account`: `account` null khi chưa đặt; `rowVersion` gửi kèm khi lưu. */
export type ReceivingBankAccountView = {
  account: ReceivingBankAccountDetails | null;
  rowVersion: string;
};

/**
 * Thân `PUT api/cooperative/receiving-bank-account`: chỉ gọi tên một tài khoản ngân hàng đang dùng của Sổ quỹ (tài khoản thêm và sửa ở
 * Sổ quỹ). `confirmAccount` là câu trả lời Có cho MSG-DEBT-01.
 */
export type SaveReceivingBankAccount = {
  cashAccountId: string;
  confirmAccount: boolean;
  rowVersion: string;
};

export type ReceivingBankAccountSaved = {
  receivingBankAccount: ReceivingBankAccountView;
  message: string;
  messageCode: string;
};

/** Loại tài khoản của Sổ quỹ: ngân hàng hoặc ví điện tử. */
export type CashAccountKind = "Bank" | "EWallet";

/**
 * Một tài khoản của Sổ quỹ (`GET api/cash-accounts?kind=Bank`). `providerName` là tên ngắn của ngân hàng; `isReceivingAccount` đánh dấu
 * tài khoản đang nhận tiền VietQR.
 */
export type CashAccount = {
  id: string;
  kind: CashAccountKind;
  bankBin: string | null;
  providerName: string;
  accountNumber: string;
  holderName: string;
  note: string | null;
  isActive: boolean;
  isReceivingAccount: boolean;
  rowVersion: string;
};
