import type { ProvenanceLot, ProvenanceWater } from "@/features/traceability/models/PublicOrigin";
import { Badge } from "@/components/Badge/Badge";
import { LocationPreview } from "@/components/LocationPreview/LocationPreview";
import { ProvenancePhotos } from "@/features/traceability/components/ProvenancePhotos/ProvenancePhotos";
import {
  careLabel, dayBadge, firstSeeding, formatWaterReading, mapLabel, seedingPhotosOn, seedSources, valueRange,
} from "@/features/traceability/utils/provenanceText";
import { date, dateTime, num } from "@/utils/format";

function StageField({ label, value, note }: { label: string; value: string | null | undefined; note?: string | null }) {
  if (!value?.trim()) return null;
  return (
    <p className="provenance-stage__field">
      <span>{label}:</span> {value}
      {note && <span className="provenance-day"> · {note}</span>}
    </p>
  );
}

const waterMetrics = [
  { label: "pH", key: "ph", suffix: "" },
  { label: "Độ mặn", key: "salinity", suffix: "\u00a0‰" },
  { label: "Nhiệt độ", key: "temperature", suffix: "\u00a0°C" },
] as const;

function WaterQuality({ water }: { water: ProvenanceWater[] }) {
  const withinThreshold = water.filter((reading) => reading.withinThreshold).length;
  const latestFirst = [...water].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="provenance-water">
      <div className="provenance-stage__entry-head">
        <h5>Chất lượng nước trong vụ</h5>
        <p className="provenance-muted">{num(water.length)} lần đo</p>
      </div>
      <dl className="provenance-water__summary">
        {waterMetrics.map(({ label, key, suffix }) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{valueRange(water.map((reading) => reading[key]))}{suffix}</dd>
          </div>
        ))}
        <div>
          <dt>Lần đo trong ngưỡng</dt>
          <dd>{num(withinThreshold)}/{num(water.length)}</dd>
        </div>
      </dl>
      <ul className="provenance-stage__entries">
        {latestFirst.map((reading, i) => (
          <li key={i} className="provenance-stage__entry">
            <div className="provenance-stage__entry-head">
              <time dateTime={reading.date}>{date(reading.date)}</time>
              {reading.withinThreshold
                ? <Badge text="Trong ngưỡng" tone="success" />
                : <Badge text="Ngoài ngưỡng" tone="warning" />}
            </div>
            {waterMetrics.map(({ label, key, suffix }) => (
              <StageField key={key} label={label} value={`${formatWaterReading(reading[key])}${suffix}`} />
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Các công đoạn có thông tin công khai của một lô đang công bố (SCR-ORIGIN-01, BR-ORIGIN-03). */
export function ProvenanceLotStages({ lot }: { lot: ProvenanceLot }) {
  const { origin } = lot;
  if (!origin) return null;

  const sources = seedSources(origin.seedings);
  const nurseries = origin.farm?.nurseries ?? [];
  const care = origin.farm?.care ?? [];
  const water = origin.farm?.water ?? [];
  const weighings = origin.weighings ?? [];
  const first = firstSeeding(lot);
  const shownSeedingDates = new Set<string>();

  const stages = [
    sources.length > 0 ? {
      title: "Nguồn giống",
      content: (
        <ul className="provenance-stage__entries">
          {sources.map((source, i) => (
            <li key={i} className="provenance-stage__entry">
              <StageField label="Loại giống" value={source.seedItemName} />
              <StageField label="Nơi cấp giống" value={source.supplierName} />
              <StageField label="Mã số doanh nghiệp" value={source.supplierTaxCode} />
              <StageField label="Địa chỉ" value={source.supplierAddress} />
              <StageField label="Mã lô giống" value={source.seedLotCode} />
              <StageField label="Ngày nhận giống" value={source.receivedDate && date(source.receivedDate)} />
            </li>
          ))}
        </ul>
      ),
    } : null,
    nurseries.length > 0 ? {
      title: "Ươm giống",
      content: (
        <ul className="provenance-stage__entries">
          {nurseries.map((nursery, i) => (
            <li key={i} className="provenance-stage__entry">
              <StageField label="Mã đợt ươm" value={nursery.code} />
              <StageField label="Vùng ươm" value={nursery.zoneName} />
              <StageField label="Ngày bắt đầu" value={date(nursery.startDate)} />
              <StageField label="Ngày hoàn thành" value={nursery.completedOn ? date(nursery.completedOn) : "Đang ươm"} />
              <ProvenancePhotos title="Ảnh ươm giống" photos={nursery.photoUrls}
                alt={(index) => `Đợt ươm giống ${i + 1} của lô ${lot.lotCode}, ảnh ${index}`} />
            </li>
          ))}
        </ul>
      ),
    } : null,
    {
      title: "Thả giống",
      content: origin.seedings.length > 0 ? (
        <ul className="provenance-stage__entries">
          {origin.seedings.map((seeding, i) => {
            const seedingDate = seeding.seedingDate;
            const photos = shownSeedingDates.has(seedingDate) ? [] : seedingPhotosOn(origin, seedingDate);
            shownSeedingDates.add(seedingDate);
            return (
              <li key={i} className="provenance-stage__entry">
                <StageField label="Ngày thả" value={seedingDate && date(seedingDate)} note={dayBadge(seedingDate, first)} />
                <StageField label="Làn" value={seeding.laneNumbers?.join(", ")} />
                <StageField label="Loại giống" value={seeding.seedItemName} />
                <ProvenancePhotos title="Ảnh thả giống" photos={photos}
                  alt={(index) => `Ảnh thả giống ngày ${date(seedingDate)} của lô ${lot.lotCode}, ảnh ${index}`} />
              </li>
            );
          })}
        </ul>
      ) : <p className="provenance-muted">Chưa có thông tin thả giống.</p>,
    },
    care.length > 0 || water.length > 0 ? {
      title: "Chăm sóc và chất lượng nước",
      content: (
        <>
          {care.length > 0 && (
            <ul className="provenance-stage__entries">
              {care.map((entry, i) => (
                <li key={i} className="provenance-stage__entry">
                  <div className="provenance-stage__entry-head">
                    <time dateTime={entry.date}>{date(entry.date)}</time>
                    <strong>{careLabel(entry.type)}</strong>
                  </div>
                  <ProvenancePhotos title="Ảnh chăm sóc" photos={entry.photoUrls}
                    alt={(index) => `Đợt chăm sóc ${i + 1} của lô ${lot.lotCode}, ảnh ${index}`} />
                </li>
              ))}
            </ul>
          )}
          {water.length > 0 && <WaterQuality water={water} />}
        </>
      ),
    } : null,
    {
      title: "Thu hoạch",
      content: (
        <>
          <StageField label="Ngày thu hoạch" value={origin.harvestDate && date(origin.harvestDate)} note={dayBadge(origin.harvestDate, first)} />
          <StageField label="Vùng nuôi" value={origin.zoneName} />
          <StageField label="Bè" value={origin.raftCode} />
          <h5 className="provenance-block-title">Vị trí bè nuôi</h5>
          {origin.map ? (
            <LocationPreview label={mapLabel(origin.map)} latitude={origin.map.latitude} longitude={origin.map.longitude}
              note={`Bè ${origin.raftCode}, ${origin.zoneName}.`} />
          ) : (
            <p className="provenance-muted">Bè {origin.raftCode} chưa có vị trí trên bản đồ.</p>
          )}
          <ProvenancePhotos title="Ảnh thu hoạch" photos={origin.harvestPhotoUrls}
            alt={(index) => `Ảnh thu hoạch của lô ${lot.lotCode}, ảnh ${index}`} />
          <ProvenancePhotos title="Ảnh bè nuôi" photos={origin.raftPhotoUrls}
            alt={(index) => `Ảnh bè ${origin.raftCode}, ảnh ${index}`} />
        </>
      ),
    },
    {
      title: "Cân hàng và bàn giao",
      content: (
        <>
          {weighings.length > 0 ? (
            <ul className="provenance-stage__entries">
              {weighings.map((weighing, i) => (
                <li key={i} className="provenance-stage__entry">
                  <StageField label="Mã phiếu cân" value={weighing.sheetCode} />
                  <StageField label="Giờ bán (hoàn thành cân)" value={dateTime(weighing.weighedAt)} />
                </li>
              ))}
            </ul>
          ) : <StageField label="Giờ bán (hoàn thành cân)" value="Chưa có thông tin" />}
          <StageField label="Địa điểm cân và bàn giao" value="Cảng cá Đặc khu Vân Đồn, TP Quảng Ninh" />
          <StageField label="Hạn sử dụng" value="Tùy theo cách bảo quản của thương lái" />
        </>
      ),
    },
  ];

  return (
    <ol className="provenance-stages">
      {stages.filter((stage) => stage !== null).map(({ title, content }, i) => (
        <li key={title} className="provenance-stage">
          <h4 className="provenance-block-title">{i + 1}. {title}</h4>
          {content}
        </li>
      ))}
    </ol>
  );
}
