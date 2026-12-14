import type { ProvenanceLot } from "@/features/traceability/models/PublicOrigin";
import { Badge } from "@/components/Badge/Badge";
import { date, num } from "@/utils/format";
import { ProvenanceLotStages } from "@/features/traceability/components/ProvenanceLotStages/ProvenanceLotStages";
import { originPlaces } from "@/features/traceability/utils/provenanceText";

/**
 * Một lô của hóa đơn trên trang truy xuất (SCR-ORIGIN-01, BR-ORIGIN-03, BR-ORIGIN-05).
 * Lô đang công bố có thông tin tóm tắt, xuất xứ và các công đoạn từ nguồn giống đến cân hàng, bàn giao.
 * Lô đã rút thông tin hiện ngày rút và lời nhắn của máy chủ.
 */
export function ProvenanceLotCard({ lot }: { lot: ProvenanceLot }) {
  const origin = lot.origin;
  const products = lot.products.length > 0 ? (
    <p className="provenance-lot__products">Sản phẩm trên hóa đơn: <strong>{lot.products.join(", ")}</strong></p>
  ) : null;

  if (lot.originState === "Withdrawn" || !origin) {
    return (
      <article className="card provenance-lot provenance-lot--withdrawn" aria-labelledby={`lot-${lot.lotCode}`}>
        <header className="provenance-lot__head">
          <h3 id={`lot-${lot.lotCode}`} className="provenance-lot__title">Lô {lot.lotCode}</h3>
          <Badge text="Đã rút thông tin nguồn gốc" tone="warning" />
        </header>
        {products}
        {lot.message && <p className="provenance-lot__note" role="note">{lot.message}</p>}
        {lot.withdrawalDate && <p className="provenance-muted">Rút thông tin ngày {date(lot.withdrawalDate)}</p>}
      </article>
    );
  }

  return (
    <article className="card provenance-lot" aria-labelledby={`lot-${lot.lotCode}`}>
      <header className="provenance-lot__head">
        <h3 id={`lot-${lot.lotCode}`} className="provenance-lot__title">Lô {lot.lotCode}</h3>
        <Badge text="Đang hiệu lực" tone="success" />
      </header>
      {products}
      <dl className="lot__facts provenance-lot__facts">
        <div className="provenance-lot__origin">
          <dt>Xuất xứ (nơi cấp giống)</dt>
          <dd>{originPlaces(origin.seedings)}</dd>
        </div>
        <div>
          <dt>Ngày thu hoạch</dt>
          <dd>{date(origin.harvestDate)}</dd>
        </div>
        <div>
          <dt>Số ngày nuôi</dt>
          <dd>{origin.daysOfFarming === null ? "Chưa có thông tin" : `${num(origin.daysOfFarming)} ngày`}</dd>
        </div>
        <div>
          <dt>Vùng nuôi</dt>
          <dd>{origin.zoneName}</dd>
        </div>
        <div>
          <dt>Bè</dt>
          <dd>{origin.raftCode}</dd>
        </div>
      </dl>

      <ProvenanceLotStages lot={lot} />
    </article>
  );
}
