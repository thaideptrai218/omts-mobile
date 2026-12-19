import type { ZoneCycleItem } from "@/features/farming/models/Cycle";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Select, useLocation, useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { PermissionsPending } from "@/features/auth/components/PermissionsPending/PermissionsPending";
import { permissionsAtom } from "@/features/auth/state/authAtoms";
import { CYCLE_STATUS, zoneCycles } from "@/features/farming/services/cultivationService";
import { USAGE, zoneLookup } from "@/features/farming/services/farmService";
import { useLoad } from "@/hooks/useLoad";
import { date, num } from "@/utils/format";
import { hasPermissionAction } from "@/utils/permissionAction";

/** Màn mở từ chức năng nào: Chu kỳ nuôi, Thả giống hay Nhật ký nuôi. Thả giống đi thẳng tới chu kỳ đang mở, nhật ký đi thẳng tới bè. */
type Goal = "cycles" | "seeding" | "logs";

const PAGE: Record<Goal, { title: string; intro: string }> = {
  cycles: { title: "Chu kỳ nuôi", intro: "Chọn bè để bắt đầu, xem hoặc đóng chu kỳ nuôi." },
  seeding: { title: "Thả giống", intro: "Chọn bè đang nuôi để ghi phiên thả giống." },
  logs: { title: "Nhật ký nuôi", intro: "Chọn bè để ghi nhật ký đi bè kèm ảnh." },
};

function goalOf(search: string): Goal {
  const value = new URLSearchParams(search).get("for");
  return value === "seeding" || value === "logs" ? value : "cycles";
}

/** Dòng mô tả chu kỳ của bè: đang nuôi từ ngày nào, hoặc chu kỳ gần nhất đóng ngày nào. */
function cycleMeta(item: ZoneCycleItem): string {
  const lanes = num(item.laneCount, "luống");
  if (item.cycle?.statusId === CYCLE_STATUS.open) return `${lanes} · nuôi từ ${date(item.cycle.startDate)}${item.cycle.productName ? ` · ${item.cycle.productName}` : ""}`;
  if (item.lastCloseDate) return `${lanes} · chu kỳ trước đóng ${date(item.lastCloseDate)}`;
  return `${lanes} · chưa có chu kỳ`;
}

/** Chu kỳ nuôi (SCR-CYCLE-01): chọn vùng, rồi chọn bè. */
export default function CyclesPage() {
  const navigate = useNavigate();
  const goal = goalOf(useLocation().search);
  const permissions = useAtomValue(permissionsAtom);
  const seesCycles = hasPermissionAction(permissions, "CULTIVATION_CYCLES", "View");
  const zones = useLoad(async () => seesCycles ? (await zoneLookup()).filter(z =>
    hasPermissionAction(permissions, "CULTIVATION_CYCLES", "View", z.id)
    && (goal !== "logs" || hasPermissionAction(permissions, "CULTIVATION_LOGS", "Create", z.id))) : [],
    [permissions, seesCycles, goal]);
  const [zoneId, setZoneId] = useState("");
  const selected = zones.data?.find(z => z.id === zoneId) ?? zones.data?.[0];
  const selectedZone = selected?.id;
  const rafts = useLoad(() => (selectedZone && hasPermissionAction(permissions, "CULTIVATION_CYCLES", "View", selectedZone)
    ? zoneCycles(selectedZone) : Promise.resolve<ZoneCycleItem[]>([])), [selectedZone, permissions]);

  const open = (item: ZoneCycleItem) => {
    const openCycle = item.cycle?.statusId === CYCLE_STATUS.open ? item.cycle : null;
    if (goal === "logs") navigate(`/manage/rafts/${item.raftId}/logs`, { state: { raftId: item.raftId, raftCode: item.raftCode, zoneId: selectedZone } });
    else if (goal === "seeding" && openCycle) navigate(`/manage/cycles/${openCycle.id}/seeding`);
    else navigate(`/manage/cycles/raft/${item.raftId}`);
  };

  const page = PAGE[goal];
  return (
    <ManagePage title={page.title}>
      <p className="form__intro">{page.intro}</p>
      {!permissions ? <PermissionsPending /> : <Loadable data={zones.data} error={zones.error} reload={() => void zones.reload()}>
        {(list) =>
          list.length ? (
            <>
              <div className="card form">
                <Select label="Vùng nuôi" value={selectedZone} onChange={(v) => setZoneId(String(v))} closeOnSelect>
                  {list.map((z) => (
                    <Select.Option key={z.id} value={z.id} title={z.name ?? z.code ?? ""} />
                  ))}
                </Select>
              </div>
              <Loadable data={rafts.data} error={rafts.error} reload={() => void rafts.reload()}>
                {(items) =>
                  items.length ? (
                    <Rows>
                      {items.map((item) => {
                        const growing = item.cycle?.statusId === CYCLE_STATUS.open;
                        return (
                          <Row key={item.raftId} title={`Bè ${item.raftCode}`} meta={cycleMeta(item)} onClick={() => open(item)}
                            badge={<Badge text={item.raftStatusId !== USAGE.inUse ? "Ngừng dùng" : growing ? "Đang nuôi" : "Chưa nuôi"}
                              tone={item.raftStatusId !== USAGE.inUse ? "neutral" : growing ? "success" : "warning"} />} />
                        );
                      })}
                    </Rows>
                  ) : (
                    <Empty title="Vùng này chưa có bè" text="Chủ HTX cần tạo bè trong vùng nuôi trước." />
                  )
                }
              </Loadable>
              {goal === "seeding" && <p className="form__hint">Bè chưa có chu kỳ đang mở thì cần bắt đầu chu kỳ nuôi trước.</p>}
            </>
          ) : (
            <Empty title="Chưa có vùng nuôi để chọn" text={goal === "logs" ? "Bạn có thể mở nhật ký đã có của bè từ danh sách Nhật ký nuôi." : undefined} />
          )
        }
      </Loadable>}
    </ManagePage>
  );
}
