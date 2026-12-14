import type { CultivationLogView, LogType } from "@/features/farming/models/CultivationLog";
import { useCallback, useState } from "react";
import { Button, Select, useNavigate } from "zmp-ui";

import { DateRange } from "@/components/DateRange/DateRange";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { ZoneFilter } from "@/features/farming/components/ZoneFilter/ZoneFilter";
import { searchLogs } from "@/features/farming/services/cultivationService";
import { LOG_TYPES, logMeta, logTitle } from "@/features/farming/utils/cultivationLogText";
import { usePaged } from "@/hooks/usePaged";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { num } from "@/utils/format";

/** Nhật ký nuôi của mọi bè trong các vùng được xem, lần đi bè mới nhất trước. Bấm vào để mở nhật ký của bè. */
export default function CultivationLogListPage() {
  const navigate = useNavigate();
  const can = useBusinessPermission();
  const [zoneId, setZoneId] = useState("");
  const [logType, setLogType] = useState<LogType | "">("");
  const [search, setSearch] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const list = usePaged<CultivationLogView>(useCallback((page) => searchLogs({ zoneId, logType, search, from: range.from, to: range.to }, page), [zoneId, logType, search, range]));

  return (
    <ManagePage title="Nhật ký nuôi"
      footer={can("CULTIVATION_LOGS", "Create") ? <Button fullWidth size="large" onClick={() => navigate("/manage/cycles?for=logs")}>Ghi nhật ký đi bè</Button> : undefined}>
      <div className="card form">
        <SearchBox placeholder="Mã bè, ghi chú" onSearch={setSearch} />
        <ZoneFilter value={zoneId} onChange={setZoneId} />
        <Select label="Loại việc" value={logType || "all"} closeOnSelect onChange={(v) => setLogType(v === "all" ? "" : (String(v) as LogType))}>
          <Select.Option value="all" title="Tất cả" />
          {LOG_TYPES.map(([key, text]) => <Select.Option key={key} value={key} title={text} />)}
        </Select>
        <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
      </div>
      <PagedList list={list} unit="nhật ký" emptyIcon="zi-edit-text" emptyTitle="Chưa có nhật ký nào" emptyText="Mỗi lần đi bè, ghi ngày, tình trạng và chụp ảnh bè.">
        {(log) => <Row key={log.id} title={logTitle(log)} meta={logMeta(log)} value={num(log.photos.length, "ảnh")} onClick={() => navigate(`/manage/rafts/${log.raftId}/logs`)} />}
      </PagedList>
    </ManagePage>
  );
}
