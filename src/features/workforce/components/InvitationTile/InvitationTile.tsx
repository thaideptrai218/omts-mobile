import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "zmp-ui";
import { AreaCard } from "@/components/AreaCard/AreaCard";
import { myWorkDayInvitations } from "@/features/workforce/services/workDayInvitationService";
import { pendingCount } from "@/features/workforce/utils/invitationText";
import { isApiError } from "@/services/errors";

/**
 * Ô "Lời mời làm việc" trên trang chủ của nhân viên, kèm số lời mời đang chờ trả lời. Tải lại mỗi khi trở về trang chủ, vì nhân viên
 * vừa trả lời ở màn lời mời. Tài khoản không có hồ sơ nhân viên (403) thì không hiện ô; lỗi mạng thì hiện ô không kèm số để vẫn mở được màn lời mời.
 */
export function InvitationTile() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [count, setCount] = useState<number | null>(null);
  const [hidden, setHidden] = useState(false);

  const atHome = pathname === "/";
  useEffect(() => {
    if (!atHome) return;
    let alive = true;
    myWorkDayInvitations().then(
      rows => { if (alive) { setHidden(false); setCount(pendingCount(rows, Date.now())); } },
      error => { if (alive) { setHidden(isApiError(error) && error.status === 403); setCount(null); } },
    );
    return () => { alive = false; };
  }, [atHome]);

  if (hidden) return null;
  const waiting = count !== null && count > 0;
  return <AreaCard area="people" title={waiting ? `Lời mời làm việc (${count})` : "Lời mời làm việc"}
    hint={waiting ? "Đang chờ bạn nhận việc hoặc từ chối" : "Xem lời mời vào kế hoạch ngày làm"}
    onClick={() => navigate("/account/work-invitations")} />;
}
