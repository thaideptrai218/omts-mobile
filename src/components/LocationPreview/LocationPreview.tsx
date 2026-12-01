import { lazy, Suspense, useState } from "react";
import { Button, Icon, Sheet } from "zmp-ui";

import "@/components/LocationPreview/LocationPreview.scss";

const PointMap = lazy(() => import("@/components/PointMap/PointMap"));

/**
 * Một vị trí trên bản đồ (ví dụ vị trí bè nuôi): nhãn, tọa độ bằng chữ và bản đồ nhỏ có ghim; nút "Xem bản đồ lớn" mở sheet để kéo, phóng.
 * Bản đồ nạp chậm (`lazy`) để màn mở nhanh, nhất là trang truy xuất công khai.
 */
export function LocationPreview({ label, latitude, longitude, note }: { label: string; latitude: number; longitude: number; note?: string }) {
  const [large, setLarge] = useState(false);
  const coords = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  const fallback = <div className="point-map__canvas" aria-busy />;
  return (
    <div className="location-preview">
      <div className="location-preview__head">
        <Icon icon="zi-location-solid" size={24} />
        <div>
          <p className="location-preview__label">{label}</p>
          <p className="location-preview__coords">{coords}</p>
          {note && <p className="form__hint">{note}</p>}
        </div>
      </div>
      <Suspense fallback={fallback}>
        <PointMap latitude={latitude} longitude={longitude} label={`${label}: ${coords}`} />
      </Suspense>
      <Button fullWidth size="large" variant="secondary" prefixIcon={<Icon icon="zi-location" />} onClick={() => setLarge(true)}>
        Xem bản đồ lớn
      </Button>
      <Sheet visible={large} onClose={() => setLarge(false)} autoHeight mask handler swipeToClose={false} title={label}>
        <div className="sheet-form form">
          {large && (
            <Suspense fallback={fallback}>
              <PointMap latitude={latitude} longitude={longitude} label={`${label}: ${coords}`} interactive />
            </Suspense>
          )}
          <p className="form__hint">Tọa độ {coords}. Dùng hai ngón tay để phóng to, thu nhỏ.</p>
          <Button fullWidth size="large" variant="secondary" onClick={() => setLarge(false)}>Đóng</Button>
        </div>
      </Sheet>
    </div>
  );
}
