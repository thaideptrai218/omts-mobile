import type { WeighingLotFilter } from "@/features/sales/models/LotWeighing";
import { useCallback, useState } from "react";
import { useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Chips } from "@/components/Chips/Chips";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { listWeighingLots } from "@/features/sales/services/lotWeighingService";
import { lotState } from "@/features/sales/utils/weighingSheets";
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

/**
 * Cân tại cảng (chốt 24/11/2026, OMTS-227; theo phiếu cân từ 03/12/2026, OMTS-223): chọn lô để xem các phiếu cân, rồi chọn phiếu để cân từng lồng. Lô tính là đã cân khi phiếu đầu tiên hoàn tất,
 * nên nhãn của lô ghi rõ còn phiếu chưa xong. "Bị báo sai" gom các lô thương lái báo lồng cân sai còn chờ HTX trả lời (chốt 02/12/2026). Chỉ Chủ HTX cân và xem phiếu cân
 * (chốt 03/12/2026).
 */
export default function WeighingsPage() {
  return <SalesGate mode="owner"><WeighingLots /></SalesGate>;
}

function WeighingLots() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<WeighingLotFilter>("waiting");
  const fetchPage = useCallback((page: number) => listWeighingLots(filter, page), [filter]);
  const list = usePaged(fetchPage);

  return (
    <ManagePage title="Cân tại cảng">
      <p className="form__intro">Chọn lô vừa thu, rồi chọn phiếu cân của đơn. Cân từng lồng, mỗi lồng lưu ngay; cân xong bấm "Hoàn tất" để lấy tổng kg của phiếu. Phiếu của thương lái khớp từng lồng và được đồng ý rồi thì chốt.</p>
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
              lot.sheetCount > 1 ? num(lot.sheetCount, "phiếu cân") : null,
              lot.weighedKg !== null ? `cân ${num(lot.weighedKg, "kg")}` : `ước ${num(lot.estimatedKg, "kg")}`,
              `thu lúc ${dateTime(lot.harvestedAt)}`,
            ].filter(Boolean).join(" · ")}
            badge={<Badge {...lotState(lot)} />}
            onClick={() => navigate(`/manage/weighings/${lot.id}`)}
          />
        )}
      </PagedList>
    </ManagePage>
  );
}
