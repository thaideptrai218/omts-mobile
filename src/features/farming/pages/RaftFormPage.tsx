import type { RaftView } from "@/features/farming/models/Raft";
import type { RaftFormSuggestion } from "@/features/farming/models/RaftForm";
import type { ZoneBoundary } from "@/features/farming/models/ZoneBoundary";
import type { Coordinates } from "@/models/Coordinates";
import { useEffect, useState } from "react";
import { Button, Input, useNavigate, useParams } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { ConfirmSheet } from "@/components/ConfirmSheet/ConfirmSheet";
import LocationInput from "@/features/farming/components/LocationInput/LocationInput";
import RaftFormImport from "@/features/farming/components/RaftFormImport/RaftFormImport";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { Section } from "@/components/Section/Section";
import { errorText } from "@/utils/errorText";
import { MESSAGES } from "@/constants/messages";
import { createRaft, getRaft, getZone, updateRaft } from "@/features/farming/services/farmService";
import { parseNumber } from "@/utils/format";
import { readCoordinates } from "@/utils/coordinates";
import { placementOf } from "@/features/farming/utils/zoneBoundary";

/** Số hàng tối đa backend nhận (RaftLaneChange.MaxLaneCount). */
const MAX_LANES = 200;
/** Giới hạn kích thước bè của backend (RaftGeometry), tính bằng mét. */
const MAX_LENGTH_M = 500;
const MAX_WIDTH_M = 200;

const text = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

/** Từ 1 mét đến `max`, tối đa 2 chữ số sau dấu phẩy (RaftGeometry.IsLengthInRange, IsWidthInRange). */
const metresOk = (n: number | null, max: number): n is number => n !== null && n >= 1 && n <= max && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

/**
 * Tách "dài x rộng" từ chữ kích thước đọc được trên giấy ("24 m x 10 m", "24x10", "24,5 x 10 m"). Số đầu là chiều dài, như
 * máy chủ đọc kích thước dạng chữ; null khi chữ không có dạng này (không đoán).
 */
function splitSize(size: string): [string, string] | null {
  const match = /^\s*(\d+(?:[.,]\d{1,2})?)\s*m?\s*[x×X*]\s*(\d+(?:[.,]\d{1,2})?)\s*m?\s*$/.exec(size);
  return match ? [match[1].replace(".", ","), match[2].replace(".", ",")] : null;
}

/**
 * Thêm bè vào một vùng (`/manage/zones/:id/rafts/new`) hoặc sửa thông tin bè (`/manage/rafts/:id/edit`), FARM-04. Sửa số hàng
 * thì backend gỡ các hàng cuối (giữ dữ liệu cũ) hoặc dùng lại hàng đã gỡ. Kích thước nhập bằng chiều dài và chiều rộng (mét) để
 * máy chủ tính diện tích; bè cũ chỉ có kích thước dạng chữ thì để trống hai ô là giữ nguyên. Tọa độ không bắt buộc.
 */
function RaftFormPage() {
  const { id: zoneId, raftId } = useParams();
  const navigate = useNavigate();
  const [raft, setRaft] = useState<RaftView | null>(null);
  const [code, setCode] = useState("");
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  // Kích thước đọc từ ảnh mà không tách được chiều dài, chiều rộng: nhắc người dùng nhập tay.
  const [sizeHint, setSizeHint] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [laneCount, setLaneCount] = useState("10");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [zoneCenter, setZoneCenter] = useState<Coordinates | null>(null);
  const [boundary, setBoundary] = useState<ZoneBoundary | null>(null);
  const [confirmOutside, setConfirmOutside] = useState(false);
  const [error, setError] = useState("");
  // Lỗi tải bè đang sửa (thay cả form, có nút Thử lại); `error` là lỗi nhập và lưu.
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saveTries, setSaveTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const editing = !!raftId;
  const applyImport = (fields: RaftFormSuggestion) => {
    if (fields.code.trim()) setCode(fields.code.trim());
    if (fields.size.trim()) {
      const parts = splitSize(fields.size);
      if (parts) {
        setLength(parts[0]);
        setWidth(parts[1]);
      }
      setSizeHint(parts ? "" : `Kích thước trên giấy ghi "${fields.size.trim()}", chưa tách được chiều dài và chiều rộng. Vui lòng nhập tay.`);
    }
    if (fields.location.trim()) setLocation(fields.location.trim());
    if (fields.notes.trim()) setNotes(fields.notes.trim());
    if (fields.latitude && fields.longitude) { setLat(fields.latitude); setLng(fields.longitude); }
    if (!editing && fields.laneCount) setLaneCount(fields.laneCount);
    setError("");
  };

  useEffect(() => {
    if (!raftId) return;
    getRaft(raftId)
      .then((r) => {
        setRaft(r);
        setCode(r.code ?? "");
        setLength(text(r.lengthM));
        setWidth(text(r.widthM));
        setLocation(r.location ?? "");
        setNotes(r.conditionNotes ?? "");
        setLat(text(r.latitude));
        setLng(text(r.longitude));
        setLaneCount(String(r.laneCount));
      })
      .catch((err) => setLoadError(errorText(err)));
  }, [raftId, attempt]);

  // Tọa độ vùng chỉ dùng căn giữa bản đồ, không gán nhầm thành vị trí của mọi bè mới. Ranh giới vùng (nếu có) dùng để báo
  // ngay khi ghim bè nằm ngoài vùng, cả lúc thêm lẫn lúc sửa bè.
  const ownerZoneId = zoneId ?? raft?.zone.id;
  useEffect(() => {
    if (!ownerZoneId) return;
    getZone(ownerZoneId)
      .then((z) => {
        if (!raftId) setZoneCenter(readCoordinates(String(z.latitude ?? ""), String(z.longitude ?? "")));
        setBoundary(z.boundary ?? null);
      })
      .catch(() => undefined);
  }, [ownerZoneId, raftId]);

  // Ghim đang nhập so với ranh giới vùng; null khi vùng chưa có ranh giới hoặc chưa có tọa độ.
  const typed = readCoordinates(lat, lng);
  const placement = typed ? placementOf(boundary, typed) : null;

  const save = async (outsideConfirmed = false) => {
    if (busy || importing || (editing && !raft)) return;
    // Tọa độ không bắt buộc, nhưng đã nhập thì phải đủ cả vĩ độ và kinh độ.
    const hasCoordinates = Boolean(lat.trim() || lng.trim());
    const position = hasCoordinates ? readCoordinates(lat, lng) : null;
    const count = parseNumber(laneCount);
    const lengthM = parseNumber(length);
    const widthM = parseNumber(width);
    // Bè cũ chỉ có kích thước dạng chữ: để trống cả hai ô thì gửi lại chữ đã lưu, máy chủ giữ nguyên.
    const keepOldSize = !length.trim() && !width.trim() && raft !== null && raft.lengthM == null && !!raft.size?.trim();
    const missing = !code.trim()
      ? "Mã bè"
      : !keepOldSize && !metresOk(lengthM, MAX_LENGTH_M)
        ? `Chiều dài (từ 1 đến ${MAX_LENGTH_M} m, tối đa 2 chữ số sau dấu phẩy)`
        : !keepOldSize && !metresOk(widthM, MAX_WIDTH_M)
          ? `Chiều rộng (từ 1 đến ${MAX_WIDTH_M} m, tối đa 2 chữ số sau dấu phẩy)`
          : hasCoordinates && !position
            ? "Tọa độ"
            : count === null || !Number.isInteger(count) || count < 1 || count > MAX_LANES
              ? "Số hàng"
              : "";
    if (missing || count === null) {
      setError(MESSAGES.MSG01(missing || "Số hàng"));
      return;
    }
    const body = {
      code: code.trim(),
      size: keepOldSize ? raft.size : null,
      lengthM: keepOldSize ? null : lengthM,
      widthM: keepOldSize ? null : widthM,
      location: location.trim() || null,
      conditionNotes: notes.trim() || null,
      latitude: position?.latitude ?? null,
      longitude: position?.longitude ?? null,
      laneCount: count,
      rowVersion: raft?.rowVersion ?? null,
    };
    // Ghim ngoài ranh giới vùng: hỏi lại một lần rồi vẫn cho lưu (PM chốt 25/11/2026, chỉ cảnh báo).
    if (!outsideConfirmed && placement?.inside === false) {
      setConfirmOutside(true);
      return;
    }
    setConfirmOutside(false);
    setBusy(true);
    setError("");
    try {
      const saved = raft ? await updateRaft(raft.id, body) : await createRaft(zoneId ?? "", body);
      navigate(`/manage/rafts/${saved.raft.id}`, { replace: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  // Sửa bè mà chưa tải xong bè thì chưa hiện form: đang tải là khung chờ, lỗi thì có nút Thử lại.
  const loading = editing && !raft;

  return (
    <ManagePage
      title={editing ? "Sửa bè" : "Thêm bè"}
      footer={
        <Button
          fullWidth
          size="large"
          loading={busy}
          disabled={busy || importing || (editing && !raft)}
          onClick={() => {
            setSaveTries((n) => n + 1);
            void save();
          }}
        >
          Lưu
        </Button>
      }
    >
      {loading ? (
        <Loadable data={null} error={loadError} reload={() => { setLoadError(""); setAttempt((n) => n + 1); }}>{() => null}</Loadable>
      ) : (
        <>
          <Section step={1} title="Điền nhanh từ ảnh (không bắt buộc)">
            <div className="form">
              <RaftFormImport editing={editing} disabled={busy || (editing && !raft)} onApply={applyImport} onBusyChange={setImporting} />
            </div>
          </Section>
          <fieldset disabled={busy || importing || (editing && !raft)} className="raft-form-fields">
            <div>
              <Section step={2} title="Thông tin bè">
                <div className="form">
                  <Input label="Mã bè (bắt buộc)" value={code} onChange={(e) => setCode(e.target.value)} maxLength={50} disabled={busy} />
                  <NumberInput decimal label="Chiều dài, mét (bắt buộc)" value={length} onChange={(v) => { setLength(v); setSizeHint(""); }} disabled={busy} helperText={`Dọc theo dây treo hàu, từ 1 đến ${MAX_LENGTH_M} m`} />
                  <NumberInput decimal label="Chiều rộng, mét (bắt buộc)" value={width} onChange={(v) => { setWidth(v); setSizeHint(""); }} disabled={busy} helperText={`Ngang qua các hàng, từ 1 đến ${MAX_WIDTH_M} m`} />
                  {raft && raft.lengthM == null && raft.size && (
                    <p className="form__hint">Kích thước đang lưu: {raft.size}. Nhập chiều dài và chiều rộng để hệ thống tính diện tích; để trống cả hai ô thì giữ nguyên như cũ.</p>
                  )}
                  {sizeHint && <p className="form__hint">{sizeHint}</p>}
                </div>
              </Section>
              <Section step={3} title="Vị trí của bè">
                <div className="form">
                  <LocationInput latitude={lat} longitude={lng} onChange={(latitude, longitude) => { setLat(latitude); setLng(longitude); }} mapCenter={zoneCenter} boundary={boundary} disabled={busy || importing} />
                  <Input label="Vị trí" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={500} disabled={busy} />
                </div>
              </Section>
              <Section step={4} title="Các hàng treo hàu">
                <div className="form">
                  <NumberInput label="Số hàng (bắt buộc)" value={laneCount} onChange={setLaneCount} disabled={busy} helperText={`Từ 1 đến ${MAX_LANES} hàng`} />
                  {editing && raft && (
                    <p className="form__hint">
                      Bè đang dùng {raft.laneCount} hàng. Giảm số hàng thì các hàng cuối chuyển sang Đã gỡ, dữ liệu cũ vẫn giữ; tăng thì dùng lại hàng đã gỡ trước.
                    </p>
                  )}
                </div>
              </Section>
              <Section step={5} title="Ghi chú">
                <div className="form">
                  <Input.TextArea label="Ghi chú tình trạng" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} showCount disabled={busy} />
                  {/* Bấm Lưu lại mà vẫn cùng một lỗi thì key đổi để FormError cuộn tới lần nữa. */}
                  <FormError key={saveTries} text={error} />
                </div>
              </Section>
            </div>
          </fieldset>
          <ConfirmSheet
            visible={confirmOutside}
            title="Bè nằm ngoài ranh giới vùng"
            message={`Vị trí bè cách ranh giới vùng theo sơ đồ cấp phép khoảng ${Math.round(placement?.distanceM ?? 0).toLocaleString("vi-VN")} m. Bạn đã kiểm tra lại và vẫn muốn lưu?`}
            confirmText="Vẫn lưu"
            cancelText="Sửa lại vị trí"
            busy={busy}
            onClose={() => setConfirmOutside(false)}
            onConfirm={() => void save(true)}
          />
        </>
      )}
    </ManagePage>
  );
}

export default RaftFormPage;
