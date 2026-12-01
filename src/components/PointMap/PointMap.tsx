import { useEffect, useRef, useState } from "react";
import { Button } from "zmp-ui";
import vietmapgl from "@vietmap/vietmap-gl-js";
import "@vietmap/vietmap-gl-js/dist/vietmap-gl.css";

import { VIETMAP_API_KEY } from "@/constants/env";

import "@/components/PointMap/PointMap.scss";

/**
 * Bản đồ chỉ để xem, có một ghim tại `latitude`, `longitude` (bản đồ VIETMAP như màn bè, không mở trang ngoài Mini App).
 * `interactive` false là ảnh tĩnh nằm trong trang, không nuốt thao tác cuộn; true là bản đồ kéo, phóng được (mở trong sheet).
 * Tải chậm hoặc lỗi thì báo và cho thử lại; chưa cấu hình khóa bản đồ thì không hiện gì (người xem vẫn có tọa độ bằng chữ).
 * Gói bản đồ nặng nên chỉ nạp qua `LazyPointMap`.
 */
export default function PointMap({ latitude, longitude, label, interactive = false, zoom = 15 }: {
  latitude: number; longitude: number; label: string; interactive?: boolean; zoom?: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!VIETMAP_API_KEY || !container.current) return;
    let map: vietmapgl.Map | undefined;
    let observer: ResizeObserver | undefined;
    let disposed = false;
    let loaded = false;
    setReady(false);
    setError("");
    const timer = window.setTimeout(() => { if (!loaded && !disposed) setError("Bản đồ tải chậm. Bạn có thể thử lại."); }, 9000);
    try {
      map = new vietmapgl.Map({
        container: container.current,
        style: `https://maps.vietmap.vn/maps/styles/hm/style.json?apikey=${encodeURIComponent(VIETMAP_API_KEY)}`,
        center: [longitude, latitude],
        zoom,
        interactive,
        attributionControl: {},
      });
      new vietmapgl.Marker({ color: "#0050C8" }).setLngLat([longitude, latitude]).addTo(map);
      if (interactive) map.addControl(new vietmapgl.NavigationControl({ showCompass: false }), "top-right");
      map.on("load", () => {
        if (disposed || !map) return;
        loaded = true;
        window.clearTimeout(timer);
        setReady(true);
        map.resize();
      });
      map.on("error", (event) => {
        // Một ô bản đồ lỗi sau khi đã tải thì vẫn xem được: không báo.
        const source = event as { sourceId?: string; tile?: unknown };
        if (loaded && (source.sourceId || source.tile)) return;
        const status = (event.error as Error & { status?: number }).status;
        if (!disposed) setError(status === 423 || status === 429 ? "Bản đồ đang bị giới hạn lượt tải, vui lòng thử lại sau." : "Không tải được bản đồ. Vui lòng kiểm tra kết nối rồi thử lại.");
      });
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(() => map?.resize());
        observer.observe(container.current);
      }
    } catch {
      setError("Thiết bị chưa mở được bản đồ.");
    }
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      observer?.disconnect();
      map?.remove();
    };
  }, [latitude, longitude, interactive, zoom, attempt]);

  if (!VIETMAP_API_KEY) return null;
  return (
    <div className="point-map">
      <div ref={container} className={`point-map__canvas${interactive ? " point-map__canvas--large" : ""}`} role="img" aria-label={label} />
      {!ready && !error && <p className="form__hint" role="status">Đang tải bản đồ…</p>}
      {error && (
        <div role="alert">
          <p className="form__hint">{error}</p>
          <Button size="small" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>Thử lại bản đồ</Button>
        </div>
      )}
    </div>
  );
}
