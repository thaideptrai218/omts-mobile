import type { InvoiceQuestion } from "@/features/sales/models/InvoiceEditor";
import { Button, Sheet } from "zmp-ui";

/** Câu hỏi của máy chủ khi lưu hóa đơn: trả lời thì lưu lại với câu trả lời đó, hoặc quay lại sửa. */
export function InvoiceQuestionSheet({ question, busy, onAnswer, onClose }: { question: InvoiceQuestion | null; busy: boolean; onAnswer: (yes: boolean) => void; onClose: () => void }) {
  return (
    <Sheet visible={!!question} onClose={() => { if (!busy) onClose(); }} autoHeight mask handler swipeToClose={!busy} maskClosable={!busy} title={question?.title ?? ""}>
      <div className="sheet-form form">
        <p className="form__intro">{question?.text}</p>
        <div className="sheet-actions">
          <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => onAnswer(true)}>{question?.yes}</Button>
          {question?.no && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => onAnswer(false)}>{question.no}</Button>}
          <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={onClose}>Quay lại sửa</Button>
        </div>
      </div>
    </Sheet>
  );
}
