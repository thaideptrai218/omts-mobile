import { useState } from "react";
import { ImageViewer } from "zmp-ui";

import { absoluteUrl } from "@/services/httpClient";

/**
 * Lưới ảnh của trang truy xuất (ảnh thu hoạch, ảnh bè, ảnh sản phẩm). Bấm một ảnh để xem to ngay trong app, vuốt để xem ảnh khác; không mở trang ngoài.
 * Link ảnh đã ký chỉ dùng được ít phút, mở lại trang là có link mới. Không có ảnh thì không hiện gì.
 */
export function ProvenancePhotos({ title, photos, alt }: { title: string; photos: string[]; alt: (index: number) => string }) {
  const [opened, setOpened] = useState<number | null>(null);
  const images = photos.map((url, i) => ({ src: absoluteUrl(url) ?? "", alt: alt(i + 1) }));
  if (images.length === 0) return null;
  return (
    <section className="provenance-photos" aria-label={`${title} (${images.length})`}>
      <h4 className="provenance-block-title">{title}</h4>
      <div className="provenance-photos__grid">
        {images.map((image, i) => (
          <button key={image.src} type="button" className="provenance-photos__item" onClick={() => setOpened(i)} aria-label={`Xem to: ${image.alt}`}>
            <img src={image.src} alt={image.alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
          </button>
        ))}
      </div>
      <ImageViewer images={images} activeIndex={opened ?? 0} visible={opened !== null} onClose={() => setOpened(null)} />
    </section>
  );
}
