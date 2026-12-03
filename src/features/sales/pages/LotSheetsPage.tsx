import type { WeighingSheetRow } from "@/features/sales/models/LotWeighing";
import { useState } from "react";
import { Button, useNavigate, useParams } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { OrderPickSheet } from "@/features/sales/components/OrderPickSheet/OrderPickSheet";
import SalesGate from "@/features/sales/components/SalesGate/SalesGate";
import { useSheetRefresh } from "@/features/sales/hooks/useSheetRefresh";
import { createSheet, lotSheets } from "@/features/sales/services/lotWeighingService";
import { isLotClosed, lotStatusLabel } from "@/features/sales/utils/lotStatus";
import { canStartFreeSheet, lotCagesText, sheetCustomer, sheetState } from "@/features/sales/utils/weighingSheets";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { num } from "@/utils/format";
import "@/features/sales/styles/sales.scss";

/** "8 lồng, 390 kg", hoặc chỉ số lồng khi số kg đang bị ẩn. */
const weighedText = (sheet: WeighingSheetRow) =>
  `đã cân ${num(sheet.cageCount, "lồng")}${sheet.cageCount > 0 && sheet.cagesKg !== null ? `, ${num(sheet.cagesKg, "kg")}` : ""}`;

/**
 * Các phiếu cân của một lô (chốt 03/12/2026, OMTS-223): mỗi phiếu cho một đơn, thêm phiếu cho hàng chưa gắn đơn; bấm vào phiếu mới ra lưới lồng. Số lồng đã thu là của cả lô:
 * mọi phiếu cộng lại không cân quá số đó. Chủ HTX tạo phiếu cho đơn (`canCreateOrderSheet`); đổi đơn và xóa phiếu nằm trong từng phiếu. Danh sách tự cập nhật. Chỉ Chủ HTX xem được phiếu cân.
 */
export default function LotSheetsPage() {
  return <SalesGate mode="owner"><LotSheets /></SalesGate>;
}

function LotSheets() {
  const { lotId = "" } = useParams();
  const lot = useLoad(() => lotSheets(lotId), [lotId]);
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [picking, setPicking] = useState(false);

  useSheetRefresh({
    data: lot.data,
    load: () => lotSheets(lotId),
    apply: lot.setData,
    blocked: busy || picking,
    stopped: lot.data !== null && isLotClosed(lot.data.statusId),
    onGone: () => { lot.setData(null); void lot.reload(); },
  });

  const open = (sheetId: string) => navigate(`/manage/weighings/${lotId}/sheets/${sheetId}`);

  /** Tạo phiếu rồi mở luôn; không gửi đơn thì server trả phiếu chưa gắn đơn đang có nếu máy khác vừa tạo. */
  const create = async (salesOrderId?: string) => {
    const sheet = await run(() => createSheet(lotId, salesOrderId ? { salesOrderId } : {}), salesOrderId ? "Đã tạo phiếu cân" : undefined);
    setPicking(false);
    if (sheet) open(sheet.sheetId);
    else void lot.reload();
  };

  return (
    <ManagePage title="Phiếu cân của lô">
      <Loadable data={lot.data} error={lot.error} reload={() => void lot.reload()}>
        {(data) => {
          const sheets = [...data.sheets].sort((a, b) => Number(a.salesOrderId === null) - Number(b.salesOrderId === null) || a.number - b.number);
          const full = data.harvestedCages > 0 && data.weighedCages >= data.harvestedCages;
          return (
            <>
              <Facts items={[
                ["Lô", data.lotCode],
                ["Trạng thái lô", lotStatusLabel(data.statusId, data.status).text],
                ["Kg đã hoàn tất", data.weighedKg !== null ? num(data.weighedKg, "kg") : null],
              ]} />
              <div className="card weighing-total">
                <p className="weighing-total__value">{num(data.cagesKg, "kg")}</p>
                <p className="weighing-total__meta">{lotCagesText(data.harvestedCages, data.weighedCages)}</p>
                {full && <Badge text="Lô đã cân đủ số lồng đã thu" tone="success" />}
              </div>

              <Section title="Chọn phiếu để cân">
                {sheets.length === 0 ? <Empty icon="zi-inbox" title="Lô chưa có phiếu cân" /> : (
                  <Rows>
                    {sheets.map((sheet) => {
                      const state = sheetState(sheet);
                      return (
                        <Row
                          key={sheet.sheetId}
                          title={sheetCustomer(sheet)}
                          meta={[
                            sheet.orderCode ? `đơn ${sheet.orderCode}` : null,
                            sheet.orderKg !== null ? `đặt ${num(sheet.orderKg, "kg")}` : null,
                            weighedText(sheet),
                            sheet.traderCageCount > 0 ? `thương lái cân ${num(sheet.traderCageCount, "lồng")}` : null,
                            `phiếu ${sheet.code}`,
                          ].filter(Boolean).join(" · ")}
                          badge={<Badge text={state.text} tone={state.tone} />}
                          onClick={() => open(sheet.sheetId)}
                        />
                      );
                    })}
                  </Rows>
                )}
              </Section>

              {(canStartFreeSheet(data) || data.canCreateOrderSheet) && (
                <div className="button-stack">
                  {canStartFreeSheet(data) && <Button fullWidth size="large" disabled={busy} onClick={() => void create()}>Cân hàng chưa gắn đơn</Button>}
                  {data.canCreateOrderSheet && <Button fullWidth size="large" variant="secondary" disabled={busy} onClick={() => setPicking(true)}>Tạo phiếu cân cho đơn</Button>}
                </div>
              )}

              <OrderPickSheet
                visible={picking}
                lotId={lotId}
                title="Tạo phiếu cân cho đơn"
                confirmText="Tạo phiếu cân"
                message={(order) => `Tạo phiếu cân của lô ${data.lotCode} cho ${order}.`}
                busy={busy}
                onClose={() => setPicking(false)}
                onPick={(orderId) => void create(orderId)}
              />
            </>
          );
        }}
      </Loadable>
    </ManagePage>
  );
}
