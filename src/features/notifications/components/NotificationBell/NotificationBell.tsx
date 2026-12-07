import { useAtom, useAtomValue } from "jotai";
import { useEffect } from "react";
import { Icon, useNavigate } from "zmp-ui";

import { listNotifications } from "@/features/notifications/services/inboxService";
import { unreadCountAtom } from "@/features/notifications/state/inboxAtoms";
import { sessionAtom } from "@/features/auth/state/authAtoms";
import { onAppResumed } from "@/services/zaloService";

/**
 * Chuông thông báo ở góc trên bên trái các trang chính (góc phải là menu cố định của Zalo). Có số chưa đọc thì
 * hiện huy hiệu; số này tải lại mỗi khi trang chính hiện chuông và khi người dùng quay lại app (ví dụ bấm tin Zalo của HTX
 * lúc app đang chạy nền). Chưa liên kết tài khoản thì không hiện.
 */
function NotificationBell() {
  const navigate = useNavigate();
  const session = useAtomValue(sessionAtom);
  const [unread, setUnread] = useAtom(unreadCountAtom);

  useEffect(() => {
    if (!session) {
      setUnread(0);
      return;
    }
    const load = () =>
      listNotifications(1, 1)
        .then((page) => setUnread(page.unreadCount))
        .catch(() => {
          // Mất mạng: giữ số cũ, băng MSG07 đã báo.
        });
    void load();
    const visible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", visible);
    const offResume = onAppResumed(() => void load());
    return () => {
      document.removeEventListener("visibilitychange", visible);
      offResume();
    };
  }, [session, setUnread]);

  if (!session) return null;

  return (
    <button
      type="button"
      className="bell"
      onClick={() => navigate("/notifications")}
      aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
    >
      <Icon icon="zi-notif" size={26} />
      {unread > 0 && <span className="bell__badge">{unread > 99 ? "99+" : unread}</span>}
    </button>
  );
}

export default NotificationBell;
