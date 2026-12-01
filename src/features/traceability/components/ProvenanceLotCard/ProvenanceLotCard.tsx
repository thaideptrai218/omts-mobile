import type { ProvenanceLot } from "@/features/traceability/models/PublicOrigin";
import { Badge } from "@/components/Badge/Badge";
import { LocationPreview } from "@/components/LocationPreview/LocationPreview";
import { date, num } from "@/utils/format";
import { ProvenancePhotos } from "@/features/traceability/components/ProvenancePhotos/ProvenancePhotos";
import { dayBadge, firstSeeding, mapLabel } from "@/features/traceability/utils/provenanceText";

/**
 * Một lô của hóa đơn trên trang truy xuất, như bản web (SCR-ORIGIN-01, BR-ORIGIN-03, BR-ORIGIN-05). Lô đang công bố có:
 * - sản phẩm, ngày thu hoạch, số ngày nuôi, vùng và bè;
 * - hành trình: thả giống (giống, nhà cung cấp, mốc "Sau N ngày") rồi thu hoạch;
 * - vị trí bè nuôi (hoặc vùng khi bè chưa có vị trí) trên bản đồ VIETMAP, kèm tọa độ;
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

      <h4 className="provenance-block-title">Vị trí bè nuôi</h4>
      {origin.map ? (
        <LocationPreview label={mapLabel(origin.map)} latitude={origin.map.latitude} longitude={origin.map.longitude}
          note={`Bè ${origin.raftCode}, ${origin.zoneName}.`} />
      ) : (
        <p className="provenance-muted">Bè {origin.raftCode} chưa có vị trí trên bản đồ.</p>
      )}

      <ProvenancePhotos title="Ảnh thu hoạch" photos={origin.harvestPhotoUrls} alt={(i) => `Ảnh thu hoạch của lô ${lot.lotCode}, ảnh ${i}`} />
      <ProvenancePhotos title="Ảnh bè nuôi" photos={origin.raftPhotoUrls} alt={(i) => `Ảnh bè ${origin.raftCode}, ảnh ${i}`} />
    </article>
  );
}
