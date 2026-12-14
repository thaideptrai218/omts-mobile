import type { CultivationLogView, LogType } from "@/features/farming/models/CultivationLog";
import { useAtomValue } from "jotai";
import { useCallback, useState } from "react";
import { Button, Select, useNavigate } from "zmp-ui";

import { DateRange } from "@/components/DateRange/DateRange";
import { Empty } from "@/components/Empty/Empty";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { ZoneFilter } from "@/features/farming/components/ZoneFilter/ZoneFilter";
import { searchLogs } from "@/features/farming/services/cultivationService";
import { LOG_TYPES, logMeta, logTitle } from "@/features/farming/utils/cultivationLogText";
import { usePaged } from "@/hooks/usePaged";
import { num } from "@/utils/format";
import { hasPermissionAction } from "@/utils/permissionAction";

/** Nhật ký nuôi của mọi bè trong các vùng được xem, lần đi bè mới nhất trước. Bấm vào để mở nhật ký của bè. */
export default function CultivationLogListPage() {
  const navigate = useNavigate();
  const permissions = useAtomValue(permissionsAtom);
  const canRead = hasPermissionAction(permissions, "CULTIVATION_LOGS", "View");
  const canRecord = hasPermissionAction(permissions, "CULTIVATION_LOGS", "Create");
  const canPickRaft = canRecord && hasPermissionAction(permissions, "CULTIVATION_CYCLES", "View");
  const [zoneId, setZoneId] = useState("");
  const [logType, setLogType] = useState<LogType | "">("");
  const [search, setSearch] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const readableZone = zoneId && hasPermissionAction(permissions, "CULTIVATION_LOGS", "View", zoneId) ? zoneId : "";
  const list = usePaged<CultivationLogView>(useCallback((page) => canRead
    ? searchLogs({ zoneId: readableZone, logType, search, from: range.from, to: range.to }, page)
    : Promise.resolve({ items: [], page, pageSize: 20, total: 0 }), [canRead, readableZone, logType, search, range]));
  const openRaftLogs = (log: CultivationLogView) => navigate(`/manage/rafts/${log.raftId}/logs`, {
    state: { raftId: log.raftId, zoneId: log.zoneId, raftCode: log.raftCode },
  });

  return (
    <ManagePage title="Nhật ký nuôi"
      footer={canPickRaft ? <Button fullWidth size="large" onClick={() => navigate("/manage/cycles?for=logs")}>Ghi nhật ký đi bè</Button> : undefined}>
      {!permissions && <PermissionsPending />}
      {canRead && <>
        {canRecord && !canPickRaft && <p className="form__hint">Mở nhật ký đã có của bè để ghi lần đi bè mới. Để chọn bè chưa có nhật ký, bạn cần quyền xem bè.</p>}
        <div className="card form">
          <SearchBox placeholder="Mã bè, ghi chú" onSearch={setSearch} />
          <ZoneFilter value={readableZone} onChange={setZoneId} allowZone={id => hasPermissionAction(permissions, "CULTIVATION_LOGS", "View", id)} />
          <Select label="Loại việc" value={logType || "all"} closeOnSelect onChange={(v) => setLogType(v === "all" ? "" : (String(v) as LogType))}>
            <Select.Option value="all" title="Tất cả" />
            {LOG_TYPES.map(([key, text]) => <Select.Option key={key} value={key} title={text} />)}
          </Select>
          <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        </div>
        <PagedList list={list} unit="nhật ký" emptyIcon="zi-edit-text" emptyTitle="Chưa có nhật ký nào" emptyText="Mỗi lần đi bè, ghi ngày, tình trạng và chụp ảnh bè.">
          {(log) => <Row key={log.id} title={logTitle(log)} meta={logMeta(log)} value={num(log.photos.length, "ảnh")} onClick={() => openRaftLogs(log)} />}
        </PagedList>
      </>}
      {permissions && !canRead && (canPickRaft
        ? <p className="form__hint">Chọn Ghi nhật ký đi bè để chọn bè và ghi lần đi bè mới.</p>
        : <Empty icon="zi-lock" title={canRecord ? "Chưa có nguồn để chọn bè" : "Bạn chưa có quyền xem nhật ký nuôi"}
          text={canRecord ? "Bạn cần quyền xem bè hoặc xem nhật ký đã có để chọn bè cần ghi." : undefined} />)}
    </ManagePage>
  );
}
