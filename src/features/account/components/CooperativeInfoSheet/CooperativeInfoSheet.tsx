import type { ProvenanceCooperative } from "@/features/traceability/models/PublicOrigin";
import { useEffect, useState } from "react";
import { Button, Icon, Sheet, useSnackbar } from "zmp-ui";

import { Actions } from "@/components/Actions/Actions";
import { COOPERATIVE } from "@/constants/cooperative";
import { publicCooperative } from "@/features/account/services/cooperativeService";
import { cooperativeInfo } from "@/features/account/utils/cooperativeInfo";
import { useLoad } from "@/hooks/useLoad";
import { callPhone, openOaChat } from "@/services/zaloService";

/**
 * "Thông tin HTX và hỗ trợ" (Zalo bắt buộc hiện, CLAUDE.md mục 4). Hồ sơ HTX chỉ tải ở lần mở đầu tiên rồi giữ nguyên,
 * để đóng sheet không làm nội dung biến mất giữa hiệu ứng.
 */
export default function CooperativeInfoSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [opened, setOpened] = useState(false);
  useEffect(() => { if (visible) setOpened(true); }, [visible]);
  return (
    <Sheet visible={visible} onClose={onClose} autoHeight mask handler swipeToClose title="Thông tin HTX">
      {/* Nội dung sheet của ZaUI không tự cuộn: bọc trong .sheet-form để thấy được tới dòng "Phiên bản" Zalo bắt buộc hiện. */}
      <div className="sheet-form">{opened && <Details />}</div>
    </Sheet>
  );
}

function Details() {
  const { openSnackbar } = useSnackbar();
  const loaded = useLoad<ProvenanceCooperative | null>(() => publicCooperative(), []);
  // Mất mạng hay máy chủ lỗi: vẫn hiện thông tin dự phòng của app, không báo lỗi, vì đây là thông tin bắt buộc phải thấy.
  if (loaded.data === null && !loaded.error) return <p className="form__hint" role="status">Đang tải thông tin HTX…</p>;
  const info = cooperativeInfo(loaded.data);
  const failed = (err: unknown, fallback: string) => openSnackbar({ type: "error", text: err instanceof Error ? err.message : fallback, duration: 6000 });

  return (
    <>
      <dl className="info info--flat">
        <div>
          <dt>Đơn vị</dt>
          <dd>{info.name}</dd>
        </div>
        {COOPERATIVE.taxCode && (
          <div>
            <dt>Mã số HTX</dt>
            <dd>{COOPERATIVE.taxCode}</dd>
          </div>
        )}
        <div>
          <dt>Địa chỉ</dt>
          <dd>{info.address}</dd>
        </div>
        <div>
          <dt>Điện thoại</dt>
          <dd>{info.phone}</dd>
        </div>
        {info.email && (
          <div>
            <dt>Email</dt>
            <dd>{info.email}</dd>
          </div>
        )}
        <div>
          <dt>Dịch vụ</dt>
          <dd>{COOPERATIVE.service}</dd>
        </div>
        <div>
          <dt>Hỗ trợ và khiếu nại</dt>
          <dd>Gọi số {info.phone} hoặc nhắn tin cho Zalo OA của HTX, giờ hành chính các ngày trong tuần.</dd>
        </div>
        <div>
          <dt>Phiên bản</dt>
          <dd>{COOPERATIVE.appVersion}</dd>
        </div>
      </dl>
      <Actions>
        <Button fullWidth size="large" prefixIcon={<Icon icon="zi-chat" />}
          onClick={() => void openOaChat(COOPERATIVE.zaloOaId, info.phone).catch((err) => failed(err, `Gọi HTX số ${info.phone} nhé.`))}>
          Nhắn tin cho HTX qua Zalo
        </Button>
        <Button fullWidth size="large" variant="secondary" prefixIcon={<Icon icon="zi-call" />}
          onClick={() => void callPhone(info.phone).catch((err) => failed(err, `Gọi số ${info.phone} nhé.`))}>
          Gọi HTX
        </Button>
      </Actions>
    </>
  );
}
