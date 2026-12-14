import { useEffect, useRef, type ReactNode } from "react";
import { useLocation, useNavigate, ZMPRouter } from "zmp-ui";

import BottomNav from "@/components/BottomNav/BottomNav";
import OfflineBanner from "@/components/OfflineBanner/OfflineBanner";
import Splash from "@/components/Splash/Splash";
import SessionGuard from "@/features/auth/components/SessionGuard/SessionGuard";
import { launchTracePath } from "@/features/traceability/utils/traceLookup";

/** Chỉ đọc mã của lần mở app, kể cả khi quay lại Tổng quan với cùng địa chỉ. */
function LaunchTrace() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const path = launchTracePath(search);
    if (path) navigate(path, { animate: false });
  }, [search, navigate]);
  return null;
}

/** Khung chung: theo dõi phiên, trạng thái mạng và thanh điều hướng của Mini App. */
function MainLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ZMPRouter>
        <LaunchTrace />
        <SessionGuard />
        <OfflineBanner />
        {children}
        <BottomNav />
      </ZMPRouter>
      <Splash />
    </>
  );
}

export default MainLayout;
