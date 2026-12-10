import type { SetWaterThresholds, WaterThresholds } from "@/features/farming/models/WaterMeasurement";
import { useState } from "react";
import { Button, Sheet, useNavigate, useParams } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { Actions } from "@/components/Actions/Actions";
import { Badge } from "@/components/Badge/Badge";
import { Empty } from "@/components/Empty/Empty";
import { Facts } from "@/components/Facts/Facts";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { MenuRows } from "@/components/MenuRows/MenuRows";
import { NumberInput } from "@/components/NumberInput/NumberInput";
import { ReasonSheet } from "@/components/ReasonSheet/ReasonSheet";
import { Row } from "@/components/Row/Row";
import { Rows } from "@/components/Rows/Rows";
import { Section } from "@/components/Section/Section";
import { useAction } from "@/hooks/useAction";
import { useLoad } from "@/hooks/useLoad";
import { MESSAGES } from "@/constants/messages";
import { getZone, listRafts, setZoneInUse, setZoneThresholds, USAGE, zoneLicenses, zoneThresholds } from "@/features/farming/services/farmService";
import { date, num, parseNumber } from "@/utils/format";
import { DOCUMENT_TYPE, LICENSE_STATE, statusLabel } from "@/utils/labels";

/** Chi tiết một vùng nuôi: thông tin, giấy tờ, ngưỡng chỉ số nước và các bè. */
function ZoneDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const zone = useLoad(() => getZone(id), [id]);
  const licenses = useLoad(() => zoneLicenses(id), [id]);
  const rafts = useLoad(() => listRafts(id), [id]);
  const thresholds = useLoad(() => zoneThresholds(id), [id]);
  const { busy, run } = useAction();
  const [statusOpen, setStatusOpen] = useState(false);
  const [thresholdOpen, setThresholdOpen] = useState(false);

  const inUse = zone.data?.statusId === USAGE.inUse;

  // Bản đồ và sửa chỉ có khi đã tải được vùng; thêm giấy tờ, thêm bè chỉ cần mã vùng trên đường dẫn.
  const actions = [
    ...(zone.data
      ? [
          { key: "map", title: "Bản đồ bè", hint: "Xem vị trí các bè trên bản đồ", icon: "zi-location" as const, onClick: () => navigate(`/manage/zones/${id}/map`) },
          { key: "boundary", title: "Ranh giới vùng", hint: "Đọc tọa độ góc từ ảnh sơ đồ cấp phép", icon: "zi-photo-search" as const, onClick: () => navigate(`/manage/zones/${id}/boundary`) },
          { key: "edit", title: "Sửa thông tin vùng", hint: "Đổi tên, vị trí, diện tích", icon: "zi-edit" as const, onClick: () => navigate(`/manage/zones/${id}/edit`) },
        ]
      : []),
    { key: "license", title: "Thêm giấy tờ", hint: "Thêm giấy tờ pháp lý cho vùng này", icon: "zi-file" as const, onClick: () => navigate(`/manage/licenses/new?zone=${id}`) },
    { key: "raft", title: "Thêm bè", hint: "Thêm một bè mới vào vùng này", icon: "zi-more-grid" as const, onClick: () => navigate(`/manage/zones/${id}/rafts/new`) },
  ];

  return (
    <ManagePage
      title={zone.data?.name ?? "Vùng nuôi"}
      footer={
        <Button fullWidth size="large" onClick={() => navigate(`/manage/water?zone=${id}`)}>
          Xem số đo nước
        </Button>
      }
    >
      <Loadable data={zone.data} error={zone.error} reload={() => void zone.reload()}>
        {(z) => {
          const status = statusLabel(z.status);
          return (
            <Facts
              items={[
                ["Mã vùng", z.code],
                ["Trạng thái", <Badge key="s" text={status.text} tone={status.tone} />],
                // Vị trí và diện tích không bắt buộc nên luôn hiện dòng, chưa có thì ghi "—".
                ["Vị trí", z.location?.trim() || "—"],
                ["Diện tích", z.area !== null ? num(z.area, "ha") : "—"],
                ["Ranh giới", z.boundary?.features.length ? `Theo sơ đồ cấp phép, ${z.boundary.features.length} khu` : "Chưa có"],
                ["Bè đang dùng", `${num(z.inUseRaftCount)} bè`],
              ]}
            />
          );
        }}
      </Loadable>

      <Section title="Thao tác">
        <MenuRows items={actions} />
        {zone.data && (
          <Actions>
            <Button variant="secondary" size="large" type={inUse ? "danger" : "highlight"} onClick={() => setStatusOpen(true)}>
              {inUse ? "Ngừng dùng vùng nuôi" : "Dùng lại vùng nuôi"}
            </Button>
          </Actions>
        )}
      </Section>

      <Section title="Giấy tờ pháp lý">
        <Loadable data={licenses.data} error={licenses.error} reload={() => void licenses.reload()}>
          {(overview) =>
            overview.licenses.length === 0 ? (
              <Empty icon="zi-file" title="Chưa có giấy tờ" />
            ) : (
              <Rows>
                {overview.licenses.map((l) => {
                  const state = LICENSE_STATE[l.state] ?? { text: l.state, tone: "neutral" as const };
                  return (
                    <Row
                      key={l.documentId ?? `thieu-${l.documentType ?? l.documentTypeName ?? ""}`}
                      title={DOCUMENT_TYPE[l.documentType ?? ""] ?? l.documentTypeName}
                      meta={l.documentNumber ? `Số ${l.documentNumber}${l.expiryDate ? ` · hết hạn ${date(l.expiryDate)}` : ""}` : "Chưa có giấy tờ này"}
                      badge={<Badge text={state.text} tone={state.tone} />}
                      onClick={() => navigate(l.documentId ? `/manage/licenses/${l.documentId}` : `/manage/licenses/new?zone=${id}&type=${l.documentType ?? ""}`)}
                    />
                  );
                })}
              </Rows>
            )
          }
        </Loadable>
      </Section>

      <Section title="Chỉ số nước">
        <Loadable data={thresholds.data} error={thresholds.error} reload={() => void thresholds.reload()}>
          {(t) => (
            <>
              <Facts
                items={[
                  ["Ngưỡng pH", range(t.thresholds.phMin, t.thresholds.phMax, "")],
                  ["Ngưỡng độ mặn", range(t.thresholds.salinityMin, t.thresholds.salinityMax, "‰")],
                  ["Ngưỡng nhiệt độ", range(t.thresholds.temperatureMin ?? null, t.thresholds.temperatureMax ?? null, "°C")],
                ]}
              />
              <Actions>
                <Button variant="secondary" size="large" onClick={() => setThresholdOpen(true)}>
                  Đổi ngưỡng
                </Button>
              </Actions>
            </>
          )}
        </Loadable>
      </Section>

      <Section title="Bè">
        <Loadable data={rafts.data} error={rafts.error} reload={() => void rafts.reload()}>
          {(list) =>
            list.length === 0 ? (
              <Empty icon="zi-more-grid" title="Vùng này chưa có bè" />
            ) : (
              <Rows>
                {list.map((r) => {
                  const s = statusLabel(r.status);
                  return (
                    <Row
                      key={r.id}
                      title={`Bè ${r.code}`}
                      meta={[r.size, `${r.laneCount} hàng`, r.currentCycle ? `đang nuôi từ ${date(r.currentCycle.startDate)}` : null].filter(Boolean).join(" · ")}
                      badge={r.statusId !== USAGE.inUse ? <Badge text={s.text} tone={s.tone} /> : undefined}
                      onClick={() => navigate(`/manage/rafts/${r.id}`)}
                    />
                  );
                })}
              </Rows>
            )
          }
        </Loadable>
      </Section>

      <ReasonSheet
        visible={statusOpen}
        title={inUse ? "Ngừng dùng vùng nuôi" : "Dùng lại vùng nuôi"}
        intro={inUse ? "Vùng ngừng dùng không nhận bè, chu kỳ nuôi hay số đo mới. Dữ liệu cũ vẫn giữ nguyên." : "Vùng sẽ dùng lại được cho bè và số đo mới."}
        confirmText={inUse ? "Ngừng dùng" : "Dùng lại"}
        busy={busy}
        danger={inUse}
        onClose={() => setStatusOpen(false)}
        onConfirm={async (reason) => {
          if (!zone.data) return false;
          const saved = await run(() => setZoneInUse(id, !inUse, reason, zone.data!.rowVersion), inUse ? "Đã ngừng dùng vùng nuôi." : "Đã dùng lại vùng nuôi.");
          if (saved) zone.setData(saved);
          return !!saved;
        }}
      />

      {thresholds.data && (
        <ThresholdSheet
          visible={thresholdOpen}
          initial={thresholds.data.thresholds}
          onClose={() => setThresholdOpen(false)}
          onSave={async (value) => {
            const saved = await run(() => setZoneThresholds(id, value), MESSAGES.MSG10("ngưỡng chỉ số nước"));
            if (saved) thresholds.setData(saved);
            return !!saved;
          }}
          busy={busy}
        />
      )}
    </ManagePage>
  );
}

function range(min: number | null, max: number | null, unit: string) {
  if (min === null && max === null) return "Chưa đặt";
  return `${num(min)} – ${num(max)}${unit ? ` ${unit}` : ""}`;
}

type Pair = [number | null, number | null];

/** Đúng tối đa 2 chữ số sau dấu phẩy, như cột ngưỡng của backend. */
const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

/**
 * Đọc một cặp ngưỡng theo quy tắc của backend (WaterThresholdRules, BR-WATER-03): có cả số thấp nhất và cao nhất, hoặc để trống cả
 * hai; mỗi số từ 0 đến `limit`, tối đa 2 chữ số sau dấu phẩy; số thấp nhất nhỏ hơn số cao nhất. Trả câu báo lỗi khi sai.
 */
function readPair(lowText: string, highText: string, name: string, limit: number, unit: string): Pair | string {
  const low = parseNumber(lowText);
  const high = parseNumber(highText);
  const shown = `Ngưỡng ${name} (từ 0 đến ${limit}${unit}, tối đa 2 chữ số sau dấu phẩy)`;
  if ((lowText.trim() && low === null) || (highText.trim() && high === null)) return MESSAGES.MSG01(shown);
  if (low === null && high === null) return [null, null];
  if (low === null || high === null) return `Ngưỡng ${name}: nhập đủ cả số thấp nhất và số cao nhất, hoặc để trống cả hai nếu không cần kiểm tra.`;
  const valid = (n: number) => n >= 0 && n <= limit && twoDecimals(n);
  if (!valid(low) || !valid(high)) return MESSAGES.MSG01(shown);
  if (low >= high) return `Ngưỡng ${name}: số thấp nhất phải nhỏ hơn số cao nhất.`;
  return [low, high];
}

/**
 * Sửa ngưỡng pH, độ mặn, nhiệt độ của một vùng (WATER-04). Số đo ngoài ngưỡng sẽ báo cảnh báo (MSG27). Lưu là thay cả ba cặp:
 * cặp để trống là bỏ kiểm tra chỉ số đó.
 */
function ThresholdSheet({
  visible,
  initial,
  busy,
  onClose,
  onSave,
}: {
  visible: boolean;
  initial: WaterThresholds;
  busy: boolean;
  onClose: () => void;
  onSave: (value: SetWaterThresholds) => Promise<boolean>;
}) {
  const text = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));
  const [phMin, setPhMin] = useState(text(initial.phMin));
  const [phMax, setPhMax] = useState(text(initial.phMax));
  const [salMin, setSalMin] = useState(text(initial.salinityMin));
  const [salMax, setSalMax] = useState(text(initial.salinityMax));
  const [tempMin, setTempMin] = useState(text(initial.temperatureMin));
  const [tempMax, setTempMax] = useState(text(initial.temperatureMax));
  const [error, setError] = useState("");

  const save = async () => {
    const problems: string[] = [];
    const pair = (low: string, high: string, name: string, limit: number, unit: string): Pair => {
      const read = readPair(low, high, name, limit, unit);
      if (typeof read === "string") {
        problems.push(read);
        return [null, null];
      }
      return read;
    };
    const [phLow, phHigh] = pair(phMin, phMax, "pH", 14, "");
    const [salLow, salHigh] = pair(salMin, salMax, "độ mặn", 50, " ‰");
    const [tempLow, tempHigh] = pair(tempMin, tempMax, "nhiệt độ", 45, " °C");
    if (problems.length > 0) {
      setError(problems[0]);
      return;
    }
    setError("");
    const value = { phMin: phLow, phMax: phHigh, salinityMin: salLow, salinityMax: salHigh, temperatureMin: tempLow, temperatureMax: tempHigh };
    if (await onSave(value)) onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} autoHeight mask handler swipeToClose title="Ngưỡng chỉ số nước">
      <div className="sheet-form form">
        <p className="form__intro">
          Số đo nằm ngoài khoảng này sẽ được đánh dấu vượt ngưỡng và gửi cảnh báo. Mỗi chỉ số nhập đủ hai số, hoặc để trống cả hai nếu không cần kiểm tra.
        </p>
        <NumberInput decimal label="pH thấp nhất" value={phMin} onChange={setPhMin} disabled={busy} />
        <NumberInput decimal label="pH cao nhất" value={phMax} onChange={setPhMax} disabled={busy} />
        <NumberInput decimal label="Độ mặn thấp nhất (‰)" value={salMin} onChange={setSalMin} disabled={busy} />
        <NumberInput decimal label="Độ mặn cao nhất (‰)" value={salMax} onChange={setSalMax} disabled={busy} />
        <NumberInput decimal label="Nhiệt độ thấp nhất (°C)" value={tempMin} onChange={setTempMin} disabled={busy} />
        <NumberInput decimal label="Nhiệt độ cao nhất (°C)" value={tempMax} onChange={setTempMax} disabled={busy} />
        <FormError text={error} />
        <Button fullWidth size="large" loading={busy} disabled={busy} onClick={() => void save()}>
          Lưu ngưỡng
        </Button>
      </div>
    </Sheet>
  );
}

export default ZoneDetailPage;
