import type { WeighingLotFilter, WeighingLotRow } from "@/features/sales/models/LotWeighing";
import { useCallback, useState } from "react";
import { useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { listWeighingLots } from "@/features/sales/services/lotWeighingService";
import { lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { usePaged } from "@/hooks/usePaged";
import { dateTime, num } from "@/utils/format";

const FILTERS: [WeighingLotFilter, string][] = [
  ["waiting", "Chờ cân"],
  ["disputed", "Bị báo sai"],
  ["weighed", "Đã cân"],
];

const EMPTY: Record<WeighingLotFilter, [string, string | undefined]> = {
  waiting: ["Không có lô nào chờ cân", "Lô thu hoạch ghi theo kế hoạch của đơn sẽ hiện ở đây để cân."],
  disputed: ["Không có lô nào bị báo cân sai", "Thương lái báo lồng cân sai thì lô hiện ở đây cho tới khi HTX trả lời."],
  weighed: ["Chưa có lô nào đã cân", undefined],
};

/** Việc của lô: chờ cân, hoặc bước của số cân gửi qua lại với thương lái; lô không có thương lái thì trạng thái của lô. */
function lotBadge(lot: WeighingLotRow) {
  if (lot.weighingStage === "AwaitingCooperative") return <Badge text="Bị báo sai, cần trả lời" tone="danger" />;
  if (lot.weighedKg === null) return <Badge text="Chờ cân" tone="warning" />;
  if (lot.weighingStage === "Weighing") return <Badge text="Có lồng sửa, chưa gửi lại" tone="warning" />;
  if (lot.weighingStage === "AwaitingTrader") return <Badge text="Chờ thương lái đồng ý" tone="neutral" />;
  if (lot.weighingStage === "Agreed") return <Badge text="Thương lái đã đồng ý" tone="success" />;
  return <Badge text={lotStatusLabel(lot.statusId, lot.status).text} tone="neutral" />;
}

/**
 * Cân tại cảng (chốt 24/11/2026, OMTS-227): mỗi lần thu hàng cho một đơn là một lô thu hoạch. Chọn lô để cân từng lồng rồi hoàn tất; lô đã cân vẫn mở lại
 * được để sửa một lồng cho tới khi lô đóng. "Bị báo sai" gom các lô thương lái báo lồng cân sai còn chờ HTX trả lời (chốt 02/12/2026). Backend chỉ trả lô trong vùng người dùng phụ trách.
 */
export default function WeighingsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<WeighingLotFilter>("waiting");
  const fetchPage = useCallback((page: number) => listWeighingLots(filter, page), [filter]);
  const list = usePaged(fetchPage);

  return (
    <ManagePage title="Cân tại cảng">
      <p className="form__intro">Chọn lô vừa thu cho đơn của thương lái. Cân từng lồng, mỗi lồng lưu ngay; cân xong bấm "Hoàn tất" để chốt tổng số kg của lô.</p>
      <Chips options={FILTERS} value={filter} onChange={setFilter} />
      <PagedList
        list={list}
        unit="lô"
        emptyIcon="zi-inbox"
        emptyTitle={EMPTY[filter][0]}
        emptyText={EMPTY[filter][1]}
      >
        {(lot) => (
          <Row
            key={lot.id}
            title={`Lô ${lot.lotCode}`}
            meta={[
              `Bè ${lot.raftCode} · vùng ${lot.zoneCode}`,
              lot.harvestPlan ? `kế hoạch ${lot.harvestPlan.code}` : null,
              `đã thu ${num(lot.cageCount, "lồng")}`,
              lot.weighedKg !== null ? `cân ${num(lot.weighedKg, "kg")}` : `ước ${num(lot.estimatedKg, "kg")}`,
              `thu lúc ${dateTime(lot.harvestedAt)}`,
            ].filter(Boolean).join(" · ")}
            badge={lotBadge(lot)}
            onClick={() => navigate(`/manage/weighings/${lot.id}`)}
          />
        )}
      </PagedList>
    </ManagePage>
  );
}
