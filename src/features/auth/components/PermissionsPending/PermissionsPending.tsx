import { useAtomValue } from "jotai";

import { Loadable } from "@/components/Loadable/Loadable";
import { requestPermissions } from "@/features/auth/services/permissionsService";
import { permissionsLoadErrorAtom, sessionAtom } from "@/features/auth/state/authAtoms";

/**
 * Trạng thái tải quyền dùng chung cho Tổng quan và các cổng quyền. SessionGuard bắt đầu tải khi có phiên.
 */
export function PermissionsPending() {
  const failure = useAtomValue(permissionsLoadErrorAtom);
  const session = useAtomValue(sessionAtom);
  const error = failure && failure.accountId === session?.accountId ? `Không tải được quyền truy cập. ${failure.message}` : "";
  return (
    <Loadable data={null} error={error} reload={requestPermissions}>
      {() => null}
    </Loadable>
  );
}
