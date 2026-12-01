import type { ProvenanceLot } from "@/features/traceability/models/PublicOrigin";
import { Icon } from "zmp-ui";

import { Badge } from "@/components/Badge/Badge";
import { date, num } from "@/utils/format";
import { ProvenancePhotos } from "@/features/traceability/components/ProvenancePhotos/ProvenancePhotos";
import { dayBadge, firstSeeding, mapLabel, mapText } from "@/features/traceability/utils/provenanceText";

/**
 * Một lô của hóa đơn trên trang truy xuất, như bản web (SCR-ORIGIN-01, BR-ORIGIN-03, BR-ORIGIN-05). Lô đang công bố có:
 * - sản phẩm, ngày thu hoạch, số ngày nuôi, vùng và bè;
 * - hành trình: thả giống (giống, nhà cung cấp, mốc "Sau N ngày") rồi thu hoạch;
 * - vị trí bè (hoặc vùng) bằng tọa độ;
 * - ảnh thu hoạch và ảnh bè.
 * Lô đã rút thông tin chỉ có ngày rút và lời nhắn của máy chủ, không bao giờ có lý do.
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

  const first = firstSeeding(lot);
  const place = `bè ${origin.raftCode}, ${origin.zoneName}`;
  return (
    <article className="card provenance-lot" aria-labelledby={`lot-${lot.lotCode}`}>
      <header className="provenance-lot__head">
        <h3 id={`lot-${lot.lotCode}`} className="provenance-lot__title">Lô {lot.lotCode}</h3>
        <Badge text="Đang hiệu lực" tone="success" />
      </header>
      {products}
      <dl className="lot__facts provenance-lot__facts">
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

      <h4 className="provenance-block-title">Hành trình của lô</h4>
      {origin.seedings.length === 0 && <p className="provenance-muted">Chưa có thông tin thả giống.</p>}
      <ol className="journey">
        {origin.seedings.map((s, i) => (
          <li key={`seed-${i}`} className="journey__step">
            <p className="journey__title">Thả giống</p>
            <p className="journey__date">
              {date(s.seedingDate)}
              {dayBadge(s.seedingDate, first) && <span className="provenance-day"> · {dayBadge(s.seedingDate, first)}</span>}
            </p>
            <p className="journey__detail">
              {s.seedItemName}.{s.supplierName ? ` Nhà cung cấp: ${s.supplierName}.` : ""} Thả tại {place}.
            </p>
          </li>
        ))}
        <li className="journey__step">
          <p className="journey__title">Thu hoạch</p>
          <p className="journey__date">
            {date(origin.harvestDate)}
            {dayBadge(origin.harvestDate, first) && <span className="provenance-day"> · {dayBadge(origin.harvestDate, first)}</span>}
          </p>
          <p className="journey__detail">Thu hoạch tại {place}.</p>
        </li>
      </ol>

      {origin.map && (
        <div className="provenance-map">
          <Icon icon="zi-location-solid" size={28} />
          <div>
            <p className="provenance-map__label">{mapLabel(origin.map)}</p>
            <p className="provenance-map__coords">{mapText(origin.map)}</p>
            <p className="provenance-muted">Dán tọa độ này vào ứng dụng bản đồ để xem đường đi.</p>
          </div>
        </div>
      )}

      <ProvenancePhotos title="Ảnh thu hoạch" photos={origin.harvestPhotoUrls} alt={(i) => `Ảnh thu hoạch của lô ${lot.lotCode}, ảnh ${i}`} />
      <ProvenancePhotos title="Ảnh bè nuôi" photos={origin.raftPhotoUrls} alt={(i) => `Ảnh bè ${origin.raftCode}, ảnh ${i}`} />
    </article>
  );
}
