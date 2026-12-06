import type { NotificationPreferences, NotificationPushChange } from "@/features/notifications/models/NotificationPreferences";
import { useCallback, useEffect, useState } from "react";
import { Button, Switch, useSnackbar } from "zmp-ui";

import FormError from "@/components/FormError/FormError";
import { Loadable } from "@/components/Loadable/Loadable";
import { ManagePage } from "@/components/ManagePage/ManagePage";
import { Section } from "@/components/Section/Section";
import { MESSAGES } from "@/constants/messages";
import { errorText } from "@/utils/errorText";
import { getNotificationPreferences, saveNotificationPreferences } from "@/features/notifications/services/notificationsService";
import { KINDS } from "@/features/notifications/utils/notificationKinds";

/**
 * ACS-07 tùy chọn thông báo: mọi thông báo luôn có trong app; với từng loại, người dùng chọn có gửi thêm qua Zalo hay không.
 * Loại bắt buộc luôn gửi (MSG23). Kênh gửi là Zalo ZNS/OA do backend gửi (chốt 06/12/2026, OMTS-215), nên app không xin quyền
 * nhận thông báo và không đăng ký thiết bị.
 */
function NotificationPreferencesPage() {
  const { openSnackbar } = useSnackbar();
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [loadError, setLoadError] = useState("");
  const [values, setValues] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const apply = useCallback((next: NotificationPreferences) => {
    setPrefs(next);
    setValues(Object.fromEntries(next.types.map((t) => [t.type, t.push])));
  }, []);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      apply(await getNotificationPreferences());
    } catch (err) {
      setLoadError(errorText(err));
    }
  }, [apply]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!prefs) return;
    const items: NotificationPushChange[] = prefs.types
      .filter((t) => !t.mandatory && (values[t.type] ?? t.push) !== t.push)
      .map((t) => ({ type: t.type, push: values[t.type] ?? t.push }));
    if (items.length === 0) {
      openSnackbar({ text: "Không có thay đổi nào.", type: "info", duration: 3000 });
      return;
    }
    setSaving(true);
    setError("");
    try {
      apply(await saveNotificationPreferences(items));
      openSnackbar({ text: MESSAGES.MSG10("tùy chọn thông báo"), type: "success", duration: 4000 });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ManagePage
      title="Tùy chọn thông báo"
      footer={
        prefs ? (
          <Button fullWidth size="large" loading={saving} disabled={saving} onClick={() => void save()}>
            Lưu tùy chọn
          </Button>
        ) : undefined
      }
    >
      <Loadable data={prefs} error={loadError} reload={() => void load()}>
        {(p) => (
          <Section title="Báo qua Zalo">
            <p className="form__intro">
              Mọi thông báo đều có trong mục Thông báo của app. Bật thêm ở đây để HTX Thủy Sản Trung Nam gửi tin qua Zalo, bạn xem được ngay cả khi không mở app.
            </p>
            <p className="pref__note">Việc gửi tin Zalo cho các thông báo này đang được hoàn thiện; lựa chọn của bạn được lưu sẵn.</p>
            <ul className="pref__rows card pref">
              {p.types.map((t) => {
                const label = KINDS[t.type]?.title ?? t.name;
                const checked = t.mandatory ? true : (values[t.type] ?? t.push);
                return (
                  <li key={t.type} className="pref__row">
                    <div className="pref__text">
                      <span className="pref__label">{label}</span>
                      {t.mandatory && <span className="pref__reason">{MESSAGES.MSG23}</span>}
                    </div>
                    <Switch
                      checked={checked}
                      disabled={t.mandatory}
                      aria-label={`${label}: báo qua Zalo`}
                      onChange={(e) => setValues((v) => ({ ...v, [t.type]: e.target.checked }))}
                    />
                  </li>
                );
              })}
            </ul>
            {error && (
              <div className="block">
                <FormError text={error} />
              </div>
            )}
          </Section>
        )}
      </Loadable>
    </ManagePage>
  );
}

export default NotificationPreferencesPage;
