import type { EmployeeStatusFilter as Filter } from "@/features/organization/models/Employee";
import { useCallback, useState } from "react";
import { Button, useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { SearchBox } from "@/components/SearchBox/SearchBox";
import { statusLabel } from "@/utils/labels";
import { listEmployees, STATUS_ID } from "@/features/organization/services/organizationService";

import PagedList from "@/components/PagedList/PagedList";
import { useBusinessPermission } from "@/hooks/useBusinessPermission";
import { usePaged } from "@/hooks/usePaged";

const FILTERS: [Filter, string][] = [
  ["working", "Đang làm"],
  ["left", "Đã nghỉ"],
  ["all", "Tất cả"],
];

const STATUS_FOR: Record<Filter, number | null> = { working: STATUS_ID.employeeWorking, left: STATUS_ID.employeeLeft, all: null };

/**
 * Danh sách nhân viên của HTX: tìm theo tên hoặc số điện thoại, lọc đang làm/đã nghỉ, tải thêm theo trang. Nút "Thêm nhân viên" chỉ hiện với ai có
 * quyền tạo LABOR_WORKERS: từ 09/12/2026 Quản lý vùng chỉ còn xem danh sách (backend #224).
 */
function EmployeesPage() {
  const navigate = useNavigate();
  const allowed = useBusinessPermission();
  const canAdd = allowed("LABOR_WORKERS", "Create");
  const [filter, setFilter] = useState<Filter>("working");
  const [search, setSearch] = useState("");
  const fetchPage = useCallback((page: number) => listEmployees({ search, statusId: STATUS_FOR[filter], page }), [search, filter]);
  const list = usePaged(fetchPage);

  return (
    <ManagePage
      title="Nhân viên"
      footer={
        canAdd && (
          <Button fullWidth size="large" onClick={() => navigate("/manage/employees/new")}>
            Thêm nhân viên
          </Button>
        )
      }
    >
      <SearchBox label="Tìm nhân viên" placeholder="Tên hoặc số điện thoại" onSearch={setSearch} />
      <Chips options={FILTERS} value={filter} onChange={setFilter} />
      <PagedList list={list} unit="nhân viên" emptyIcon="zi-group" emptyTitle="Không có nhân viên nào" emptyText={search ? "Thử tìm bằng tên hoặc số khác." : undefined}>
        {(e) => {
          const status = statusLabel(e.status);
          const zones = e.workingZones.map((z) => z.name ?? z.code).join(", ");
          return (
            <Row
              key={e.id}
              title={e.fullName ?? "—"}
              meta={[e.phoneNumber, zones].filter(Boolean).join(" · ")}
              badge={
                <>
                  <Badge text={status.text} tone={status.tone} />
                  {!e.account && <Badge text="Chưa có tài khoản" tone="neutral" />}
                </>
              }
              onClick={() => navigate(`/manage/employees/${e.id}`)}
            />
          );
        }}
      </PagedList>
    </ManagePage>
  );
}

export default EmployeesPage;
