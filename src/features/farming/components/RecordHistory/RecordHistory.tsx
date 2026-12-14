import type { HistoryKind, RecordHistory as History } from "@/features/farming/models/RecordHistory";
import { useState } from "react";
import { Button, Sheet } from "zmp-ui";

import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { recordHistory } from "@/features/farming/services/recordHistoryService";
import { historyActionText, historyChangeTexts } from "@/features/farming/utils/recordHistoryText";
import { useLoad } from "@/hooks/useLoad";
import { isApiError } from "@/services/errors";
import { dateTime } from "@/utils/format";
import "@/features/farming/components/RecordHistory/RecordHistory.scss";

/** Nút "Xem lịch sử sửa đổi" của một bản ghi: ai đã làm gì, lúc nào, đổi giá trị nào. Chỉ tải khi bấm. */
export function RecordHistory({ kind, id }: { kind: HistoryKind; id: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button fullWidth size="large" variant="secondary" onClick={() => setOpen(true)}>Xem lịch sử sửa đổi</Button>
    <RecordHistorySheet kind={kind} id={open ? id : null} onClose={() => setOpen(false)} />
  </>;
}

/** Bảng lịch sử mở từ một dòng trong danh sách; `id` null là đóng. */
export function RecordHistorySheet({ kind, id, onClose }: { kind: HistoryKind; id: string | null; onClose: () => void }) {
  return <Sheet visible={id !== null} onClose={onClose} autoHeight mask handler swipeToClose title="Lịch sử sửa đổi">
    <div className="sheet-form form">
      {id !== null && <Entries kind={kind} id={id} />}
      <Button fullWidth size="large" variant="secondary" onClick={onClose}>Đóng</Button>
    </div>
  </Sheet>;
}

function Entries({ kind, id }: { kind: HistoryKind; id: string }) {
  // 404: bản ghi chưa có việc nào được ghi lại.
  const loaded = useLoad(async (): Promise<History> => {
    try {
      return await recordHistory(kind, id);
    } catch (e) {
      if (isApiError(e) && e.status === 404) return { recordCode: null, entries: [] };
      throw e;
    }
  }, [kind, id]);
  return <Loadable data={loaded.data} error={loaded.error} reload={() => void loaded.reload()}>
    {({ entries }) => entries.length
      ? <Rows>{[...entries].reverse().map((e) => <Row key={e.eventId} title={historyActionText(e.actionLabel)}
        meta={<>
          <span>{dateTime(e.at)} · {e.byName}{e.byRole ? ` (${e.byRole})` : ""}</span>
          {historyChangeTexts(e.changes).map((text) => <span key={text} className="record-history__line">{text}</span>)}
          {e.reason && <span className="record-history__line">Lý do: {e.reason}</span>}
          {e.note && <span className="record-history__line">{e.note}</span>}
        </>} />)}</Rows>
      : <Empty title="Chưa có lịch sử" text="Bản ghi này chưa có lần sửa nào." />}
  </Loadable>;
}
