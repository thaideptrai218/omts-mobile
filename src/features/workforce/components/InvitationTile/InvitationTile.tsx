import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "zmp-ui";
import { AreaCard } from "@/components/AreaCard/AreaCard";
import { myWorkDayInvitations } from "@/features/workforce/services/workDayInvitationService";
import { pendingCount } from "@/features/workforce/utils/invitationText";
import { isApiError } from "@/services/errors";
import { serverNow } from "@/utils/serverClock";

/**
 * Ô "Lời mời làm việc" trên trang chủ của nhân viên, kèm số lời mời đang chờ trả lời. Tải lại mỗi khi trở về trang chủ, vì nhân viên
 * vừa trả lời ở màn lời mời. Ô ẩn tới khi có phản hồi đầu tiên; tài khoản không có hồ sơ nhân viên (403) thì không hiện ô; lỗi khác thì hiện ô không kèm số để vẫn mở được màn lời mời.
 */
export function InvitationTile() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [count, setCount] = useState<number | null>(null);
  // Ẩn tới khi có phản hồi đầu tiên: ô không chớp rồi biến mất với tài khoản không có hồ sơ nhân viên.
  const [state, setState] = useState<"loading" | "shown" | "hidden">("loading");

  const atHome = pathname === "/";
  useEffect(() => {
    if (!atHome) return;
    let alive = true;
    myWorkDayInvitations().then(
      rows => { if (alive) { setState("shown"); setCount(pendingCount(rows, serverNow())); } },
      error => { if (alive) { setState(isApiError(error) && error.status === 403 ? "hidden" : "shown"); setCount(null); } },
    );
    return () => { alive = false; };
  }, [atHome]);

  if (state !== "shown") return null;
  const waiting = count !== null && count > 0;
  return <AreaCard area="people" title={waiting ? `Lời mời làm việc (${count})` : "Lời mời làm việc"}
    hint={waiting ? "Đang chờ bạn nhận việc hoặc từ chối" : "Xem lời mời vào kế hoạch ngày làm"}
    onClick={() => navigate("/account/work-invitations")} />;
}
