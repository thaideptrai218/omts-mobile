import type { SavedPhoto } from "@/models/Photo";
import { useEffect, useRef, useState } from "react";
import { Button } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { choosePhoto } from "@/services/zaloService";
import "@/components/PhotoGrid/PhotoGrid.scss";

/**
 * Ô ảnh của phiếu ghi nhận: ảnh cũ còn giữ (`kept`), ảnh mới chụp (`photos`) và nút thêm ảnh tới tối đa `max` ảnh. Không khóa nút trong
 * lúc chọn ảnh: người dùng đóng bộ chọn thì Zalo không báo gì, khóa là kẹt luôn.
 */
export function PhotoField({ label, photos, onChange, max, kept = [], onRemoveKept, disabled = false }: {
  label: string;
  photos: Blob[];
  onChange: (photos: Blob[]) => void;
  max: number;
  kept?: readonly SavedPhoto[];
  onRemoveKept?: (id: string) => void;
  disabled?: boolean;
}) {
  const [error, setError] = useState("");
  // Ảnh trả về muộn (sau khi người dùng đã thêm ảnh khác) vẫn nối vào danh sách mới nhất.
  const latest = useRef(photos);
  latest.current = photos;
  const total = kept.length + photos.length;

  const add = async () => {
    setError("");
    try {
      const photo = await choosePhoto();
      if (photo && kept.length + latest.current.length < max) onChange([...latest.current, photo]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chưa lấy được ảnh. Vui lòng thử lại.");
    }
  };

  return <>
    <p className="form__intro">{label} Đã có {total}/{max} ảnh.</p>
    <div className="photo-grid">
      {kept.map((photo) => <Tile key={photo.id} src={photo.url} disabled={disabled} onRemove={onRemoveKept ? () => onRemoveKept(photo.id) : undefined} />)}
      {photos.map((photo, i) => <NewTile key={`new-${i}`} photo={photo} disabled={disabled} onRemove={() => onChange(photos.filter((_, j) => j !== i))} />)}
    </div>
    {total < max && <Button fullWidth size="large" variant="secondary" disabled={disabled} onClick={() => void add()}>Chụp hoặc chọn ảnh</Button>}
    <FormError text={error} />
  </>;
}

function Tile({ src, disabled, onRemove }: { src: string; disabled: boolean; onRemove?: () => void }) {
  return <div className="photo-grid__item">
    <img className="photo-grid__image" src={src} alt="Ảnh hiện trường" />
    {onRemove && <Button variant="tertiary" type="danger" disabled={disabled} onClick={onRemove}>Bỏ ảnh</Button>}
  </div>;
}

/** Ảnh mới chụp: tạo link tạm để xem trước, xóa link khi bỏ ảnh hoặc rời màn. */
function NewTile({ photo, disabled, onRemove }: { photo: Blob; disabled: boolean; onRemove: () => void }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(photo);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return src ? <Tile src={src} disabled={disabled} onRemove={onRemove} /> : null;
}
