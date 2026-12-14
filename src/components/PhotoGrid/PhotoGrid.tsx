import type { SavedPhoto } from "@/models/Photo";
import "@/components/PhotoGrid/PhotoGrid.scss";

/** Các ảnh đã lưu, chỉ xem. */
export function PhotoGrid({ photos, alt }: { photos: readonly SavedPhoto[]; alt: string }) {
  return (
    <div className="photo-grid">
      {photos.map((photo, i) => <img key={photo.id} className="photo-grid__image" src={photo.url} alt={`${alt} ${i + 1}`} loading="lazy" />)}
    </div>
  );
}
