import type { TraderWeighingRow } from "@/features/sales/models/LotWeighing";
import { useCallback } from "react";
import { useNavigate } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import PagedList from "@/components/PagedList/PagedList";
import { Row } from "@/components/Row/Row";
import { myWeighings } from "@/features/sales/services/lotWeighingService";
import { isRowClosed, rowNeedsClosing } from "@/features/sales/utils/weighingClosing";
import { rowStage } from "@/features/sales/utils/weighingDisputes";
import { usePaged } from "@/hooks/usePaged";
import { dateTime, num } from "@/utils/format";

/** Nhãn việc của một phiếu theo bước của số cân gửi qua lại (chốt 02/12/2026): có chữ, không chỉ dựa vào màu. */
function rowBadge(row: TraderWeighingRow) {
  if (row.invoiced) return <Badge text="Đã có hóa đơn" tone="success" />;
  if (isRowClosed(row)) return <Badge text={row.closure?.onBehalfReason ? "HTX đã chốt hộ" : "HTX đã chốt"} tone="success" />;
  switch (rowStage(row)) {
    case "Agreed": return <Badge text={rowNeedsClosing(row) ? "Đã đồng ý, chờ HTX chốt" : "Đã đồng ý"} tone="success" />;
    case "AwaitingTrader": return <Badge text="HTX gửi số cân, chờ bạn" tone="warning" />;
    case "AwaitingCooperative": return <Badge text="Chờ HTX trả lời lồng bạn báo sai" tone="neutral" />;
    default: return <Badge text={row.weighedAt === null ? "Chờ HTX hoàn tất" : "HTX đang sửa số cân"} tone="neutral" />;
  }
}

/**
 * Phiếu cân của thương lái (chốt 24/11/2026, OMTS-227; mỗi dòng một phiếu từ 03/12/2026, OMTS-223): các phiếu cân của đơn của mình. Thương lái cân từng lồng cùng HTX ở cảng,
 * đối chiếu với số HTX, rồi đồng ý số cân HTX gửi, hoặc báo lồng cân sai (chốt 02/12/2026); đồng ý rồi HTX chốt phiếu thì mới lập được hóa đơn (chốt 03/12/2026). Phiếu HTX đã gửi số cân và
 * đang chờ thương lái nằm trên đầu trang. Backend chỉ trả phiếu của chính thương lái.
 */
export default function MyWeighingsPage() {
  const navigate = useNavigate();
  const fetchPage = useCallback((page: number) => myWeighings(page), []);
  const list = usePaged(fetchPage);

  return (
    <ManagePage title="Phiếu cân">
      <p className="form__intro">
        Chọn phiếu cân của đơn bạn đặt. Cân từng lồng cùng HTX ở cảng; hai bên khớp từng lồng và HTX gửi số cân xong thì bạn bấm "Đồng ý số cân".
      </p>
      <PagedList
        list={list}
        unit="phiếu"
        emptyIcon="zi-file"
        emptyTitle="Chưa có phiếu cân nào"
        emptyText="Khi HTX thu hàu cho đơn của bạn, phiếu cân sẽ hiện ở đây để bạn cân cùng và đồng ý số cân."
      >
        {(row) => (
          <Row
            key={row.sheetId}
            title={row.orderCode ? `Đơn ${row.orderCode}` : `Phiếu ${row.sheetCode}`}
            meta={[
              row.orderCode ? `phiếu ${row.sheetCode}` : null,
              row.productName,
              row.weighedAt !== null && row.weighedKg !== null
                ? `HTX gửi ${num(row.weighedKg, "kg")}`
                : `HTX đã cân ${num(row.cageCount, "lồng")}${row.cagesKg !== null ? `, ${num(row.cagesKg, "kg")}` : ""}`,
              `bạn cân ${num(row.traderCageCount, "lồng")}, ${num(row.traderCagesKg, "kg")}`,
              `thu lúc ${dateTime(row.harvestedAt)}`,
            ].filter(Boolean).join(" · ")}
            badge={rowBadge(row)}
            onClick={() => navigate(`/account/weighings/${row.sheetId}`)}
          />
        )}
      </PagedList>
    </ManagePage>
  );
}
