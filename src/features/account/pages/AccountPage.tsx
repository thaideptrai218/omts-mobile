import type { AreaKey } from "@/models/Navigation";
import type { IconName } from "@/models/UI";
import NotificationBell from "@/features/notifications/components/NotificationBell/NotificationBell";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { Button, Icon, Modal, Page, useNavigate, useSnackbar } from "zmp-ui";

import { Actions } from "@/components/Actions/Actions";
import PageHeader from "@/components/PageHeader/PageHeader";
import TextSizeSheet from "@/components/TextSizeSheet/TextSizeSheet";
import TestRoleSwitcher from "@/features/development/components/TestRoleSwitcher/TestRoleSwitcher";
import { COOPERATIVE } from "@/constants/cooperative";
import CooperativeInfoSheet from "@/features/account/components/CooperativeInfoSheet/CooperativeInfoSheet";
import { describeGrants } from "@/utils/featureAccess";

import { useLogout } from "@/features/auth/hooks/useLogout";
import { unlinkZaloAccount } from "@/features/auth/services/linkService";
import { errorText } from "@/utils/errorText";
import { permissionsAtom, sessionAtom } from "@/features/auth/state/authAtoms";
import { TEXT_SIZES, textSizeAtom } from "@/services/textSizeService";

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.slice(-2).map((p) => p[0]).join("").toUpperCase();
}

function MenuRow({ icon, label, value, area, onClick }: { icon: IconName; label: string; value?: string; area: AreaKey; onClick: () => void }) {
  return (
    <li data-area={area}>
      <button type="button" className="menu-row" onClick={onClick}>
        <span className="menu-row__icon">
          <Icon icon={icon} />
        </span>
        <span className="menu-row__label">{label}</span>
        {value && <span className="menu-row__value">{value}</span>}
        <Icon icon="zi-chevron-right" className="chevron" />
      </button>
    </li>
  );
}

const SUBJECT_LABEL = {
  SystemAdministrator: "Quản trị hệ thống",
  CooperativeOwner: "Chủ HTX",
  Staff: "Nhân viên",
  Trader: "Thương lái",
} as const;

/** Tài khoản: liên kết Zalo, hồ sơ, thông báo, đăng xuất và các mục Zalo bắt buộc hiển thị. Không có mật khẩu. */
function AccountPage() {
  const navigate = useNavigate();
  const session = useAtomValue(sessionAtom);
  const permissions = useAtomValue(permissionsAtom);
  const textSize = useAtomValue(textSizeAtom);
  const { logout, busy: loggingOut } = useLogout();
  const [infoOpen, setInfoOpen] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [sizeOpen, setSizeOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const { openSnackbar } = useSnackbar();

  /**
   * Gỡ Zalo ID khỏi tài khoản (quy định Zalo: người dùng tự xóa được dữ liệu của mình): máy chủ kết thúc mọi phiên Mini App
   * của tài khoản trên mọi máy, app xóa phiên lưu trên máy này. Tài khoản và giấy tờ nghiệp vụ vẫn còn.
   */
  const unlink = async (done: string) => {
    setUnlinking(true);
    try {
      await unlinkZaloAccount();
      setUnlinkOpen(false);
      setDeleteOpen(false);
      navigate("/", { replace: true });
      openSnackbar({ text: done, type: "success", duration: 5000 });
    } catch (err) {
      openSnackbar({ text: errorText(err), type: "error", duration: 6000 });
    } finally {
      setUnlinking(false);
    }
  };
  const textSizeLabel = TEXT_SIZES.find((s) => s.key === textSize)?.label;

  return (
    <Page className="screen screen--with-nav" hideScrollbar>
      <PageHeader title="Tài khoản" bell={<NotificationBell />} />
      <div className="screen__body">
        <section aria-label="Cài đặt">
          <ul className="list">
            <MenuRow icon="zi-tune" area="buy" label="Cỡ chữ" value={textSizeLabel} onClick={() => setSizeOpen(true)} />
          </ul>
        </section>

        <section className="card profile block">
          <span className="profile__avatar" aria-hidden>
            {session ? initials(session.displayName) : <Icon icon="zi-user" size={28} />}
          </span>
          <span className="profile__text">
            <span className="profile__name">{session ? session.displayName : "Bạn chưa liên kết tài khoản"}</span>
            <span className="profile__role">
              {session ? (permissions ? describeGrants(permissions) : SUBJECT_LABEL[session.subjectType]) : "Chưa liên kết tài khoản Zalo"}
            </span>
          </span>
        </section>

        {session ? (
          <section className="block">
            <h2 className="block__title">Tài khoản của tôi</h2>
            <ul className="list">
              <MenuRow icon="zi-user" area="org" label="Hồ sơ cá nhân" onClick={() => navigate("/account/profile")} />
              {permissions?.isCooperativeOwner && (
                <MenuRow icon="zi-user-check" area="sell" label="Duyệt thương lái" onClick={() => navigate("/account/trader-requests")} />
              )}
              <MenuRow icon="zi-notif" area="people" label="Tùy chọn thông báo" onClick={() => navigate("/account/notifications")} />
            </ul>
            <Actions>
              <Button fullWidth size="large" variant="secondary" type="danger" onClick={() => setLogoutOpen(true)}>
                Đăng xuất
              </Button>
              <Button fullWidth size="large" variant="secondary" type="danger" onClick={() => setUnlinkOpen(true)}>
                Hủy liên kết Zalo
              </Button>
            </Actions>
          </section>
        ) : (
          <div className="card link-box">
            <p className="link-box__text">
              Nếu bạn là nhân viên hoặc thương lái của HTX, liên kết tài khoản Zalo để dùng các chức năng của mình. HTX chỉ dùng số điện
              thoại để đối chiếu với hồ sơ đã đăng ký. Phần tra cứu truy xuất không cần liên kết.
            </p>
            <Button fullWidth size="large" onClick={() => navigate("/link")}>
              Liên kết tài khoản
            </Button>
          </div>
        )}

        {session && import.meta.env.DEV && <TestRoleSwitcher key={session.accountId} />}
        {session && import.meta.env.DEV && (
          <Button fullWidth variant="secondary" size="large" onClick={() => navigate("/dev/payment-sandbox")}>
            Thử thanh toán · bản dev
          </Button>
        )}

        <section className="block">
          <h2 className="block__title">Thông tin và hỗ trợ</h2>
          <ul className="list">
            <MenuRow icon="zi-info-circle" area="farm" label="Thông tin HTX và hỗ trợ" onClick={() => setInfoOpen(true)} />
            <MenuRow icon="zi-shield-solid" area="org" label="Chính sách bảo mật" onClick={() => setPolicyOpen(true)} />
            <MenuRow icon="zi-note" area="people" label="Điều khoản sử dụng" onClick={() => setTermsOpen(true)} />
            {session && <MenuRow icon="zi-delete" area="stone" label="Xóa dữ liệu của tôi" onClick={() => setDeleteOpen(true)} />}
          </ul>
        </section>

        <p className="screen__note">Phiên bản {COOPERATIVE.appVersion}</p>
      </div>

      <CooperativeInfoSheet visible={infoOpen} onClose={() => setInfoOpen(false)} />

      <Modal
        visible={policyOpen}
        title="Chính sách bảo mật"
        onClose={() => setPolicyOpen(false)}
        actions={[{ text: "Đã hiểu", close: true, highLight: true }]}
      >
        <div className="policy">
          <p>Đây là chính sách bảo mật của Mini App “{COOPERATIVE.appName}” do {COOPERATIVE.name} vận hành.</p>
          <p>
            Ứng dụng chỉ dùng tên hiển thị, email và số điện thoại bạn đăng ký với HTX để liên kết tài khoản Zalo và gửi thông báo về công
            việc, đơn hàng. Dữ liệu được lưu trên máy chủ đặt tại Việt Nam và không chia sẻ cho bên thứ ba khi chưa có sự đồng ý của bạn.
          </p>
          <p>
            Bạn tự xóa được dữ liệu Zalo của mình bất cứ lúc nào ở Tài khoản, mục “Xóa dữ liệu của tôi”. Muốn xóa hẳn tài khoản, liên hệ HTX theo
            mục “Thông tin HTX và hỗ trợ”.
          </p>
        </div>
      </Modal>

      {/* Bản nháp: HTX cần đọc lại và duyệt nội dung điều khoản trước khi gửi Zalo duyệt. */}
      <Modal
        visible={termsOpen}
        title="Điều khoản sử dụng"
        onClose={() => setTermsOpen(false)}
        actions={[{ text: "Đã hiểu", close: true, highLight: true }]}
      >
        <div className="policy">
          <p>Đây là điều khoản sử dụng của Mini App “{COOPERATIVE.appName}” do {COOPERATIVE.name} vận hành.</p>
          <p>Ai cũng có thể tra cứu nguồn gốc hàu bằng mã QR hoặc mã lô mà không cần đăng nhập. Thông tin truy xuất do HTX công bố và chịu trách nhiệm.</p>
          <p>
            Các chức năng quản lý chỉ dành cho nhân viên và thương lái đã được HTX cấp tài khoản và đã liên kết với Zalo của mình. Bạn chịu trách
            nhiệm về các thông tin mình nhập vào ứng dụng.
          </p>
          <p>Mọi thắc mắc và khiếu nại, vui lòng gọi điện hoặc nhắn tin Zalo cho HTX theo mục “Thông tin HTX và hỗ trợ”.</p>
        </div>
      </Modal>

      <Modal
        visible={logoutOpen}
        title="Đăng xuất"
        description="Đăng xuất tài khoản HTX Thủy Sản Trung Nam trên máy này? Dữ liệu bảo vệ đang hiện sẽ bị xóa khỏi máy."
        onClose={() => setLogoutOpen(false)}
        actions={[
          { text: "Ở lại", close: true },
          {
            text: "Đăng xuất",
            highLight: true,
            disabled: loggingOut,
            onClick: () => {
              setLogoutOpen(false);
              void logout();
            },
          },
        ]}
      />

      <Modal
        visible={unlinkOpen}
        title="Hủy liên kết Zalo"
        description="Tài khoản HTX Thủy Sản Trung Nam của bạn vẫn còn, chỉ không còn gắn với Zalo này. Bạn sẽ phải liên kết lại để dùng app."
        onClose={() => setUnlinkOpen(false)}
        actions={[
          { text: "Giữ liên kết", close: true },
          { text: "Hủy liên kết", highLight: true, disabled: unlinking, onClick: () => void unlink("Đã hủy liên kết Zalo. Muốn dùng lại, bấm Liên kết tài khoản.") },
        ]}
      />

      {/* Zalo bắt buộc người dùng tự xóa được dữ liệu của mình (CLAUDE.md mục 6). Giấy tờ nghiệp vụ không bao giờ xóa cứng. */}
      <Modal
        visible={deleteOpen}
        title="Xóa dữ liệu của tôi"
        onClose={() => { if (!unlinking) setDeleteOpen(false); }}
        actions={[
          { text: "Giữ lại", close: true, disabled: unlinking },
          { text: unlinking ? "Đang xóa…" : "Xóa dữ liệu", danger: true, disabled: unlinking, onClick: () => void unlink("Đã xóa dữ liệu Zalo của bạn khỏi hệ thống của HTX Thủy Sản Trung Nam. Muốn dùng lại, bấm Liên kết tài khoản.") },
        ]}
      >
        <div className="policy">
          <p>Khi xóa, Zalo của bạn được gỡ khỏi tài khoản HTX Thủy Sản Trung Nam. App đăng xuất trên mọi điện thoại bạn đã liên kết và xóa phiên đăng nhập lưu trên máy này.</p>
          <p>
            HTX vẫn giữ tài khoản và các giấy tờ đã ghi như hóa đơn, phiếu cân, chấm công, công nợ, vì pháp luật buộc lưu. Muốn xóa hẳn tài khoản, liên
            hệ HTX theo mục “Thông tin HTX và hỗ trợ”.
          </p>
        </div>
      </Modal>

      <TextSizeSheet visible={sizeOpen} onClose={() => setSizeOpen(false)} />
    </Page>
  );
}

export default AccountPage;
