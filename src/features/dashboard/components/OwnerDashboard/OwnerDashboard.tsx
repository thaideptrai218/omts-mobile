import type { MyPermissions } from "@/features/auth/models/Permissions";
import type { Role } from "@/features/dashboard/models/Dashboard";
import { useRef, useState } from "react";
import { Button, Icon } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import HomeMenu from "@/features/dashboard/components/HomeMenu/HomeMenu";
import StatPanel from "@/features/dashboard/components/StatPanel/StatPanel";
import TaskList from "@/features/dashboard/components/TaskList/TaskList";

import { useLoad } from "@/hooks/useLoad";
import { loadOwnerSummary } from "@/features/dashboard/services/ownerSummaryService";

/**
 * Tổng quan của Chủ HTX. Việc cần xử lý báo bằng một dải vàng trên cùng, bấm vào cuộn tới danh sách; như vậy các thẻ khu
 * vực luôn nằm đúng một chỗ trên màn đầu. Dưới cùng là số liệu lấy từ API thật.
 */
function OwnerDashboard({ role, permissions }: { role: Role; permissions: MyPermissions }) {
  const { data, error, reload } = useLoad(loadOwnerSummary, []);
  const [retrying, setRetrying] = useState(false);
  const tasksRef = useRef<HTMLDivElement>(null);
  const taskCount = data?.tasks.length ?? 0;
  const retry = async () => {
    setRetrying(true);
    try { await reload(); }
    finally { setRetrying(false); }
  };

  return (
    <>
      {taskCount > 0 && (
        <button type="button" className="attention" onClick={() => tasksRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
          <Icon icon="zi-warning-solid" />
          <span className="attention__text">Có {taskCount} việc cần xử lý</span>
          <Icon icon="zi-chevron-down" />
        </button>
      )}
      <HomeMenu role={role} permissions={permissions} />
      {data && taskCount > 0 && (
        <div ref={tasksRef}>
          <TaskList title="Cần xử lý" tasks={data.tasks} />
        </div>
      )}
      <div className="block">
        <Loadable data={data} error={error} reload={() => void reload()}>
          {(summary) => (
            <>
              {(summary.failedSources.length > 0 || error) && (
                <div className="card form">
                  <FormError text={error || `Chưa tải được ${summary.failedSources.join(", ")}.`} />
                  <Button fullWidth size="large" variant="secondary" loading={retrying} disabled={retrying} onClick={() => void retry()}>Thử lại</Button>
                </div>
              )}
              {summary.tasks.length === 0 && summary.failedSources.length === 0 && <p className="screen__note">Không có việc nào cần xử lý ngay.</p>}
              {summary.stats.length > 0 && <StatPanel stats={summary.stats} />}
            </>
          )}
        </Loadable>
      </div>
    </>
  );
}

export default OwnerDashboard;
