import type { Stat, Task } from "@/features/dashboard/models/Dashboard";

/**
 * Số liệu và việc cần làm trên Tổng quan của Chủ HTX, gom từ các API đã có (vùng nuôi, tổng quan nước, phiếu nhập,
 * công nợ nhà cung cấp, yêu cầu thương lái, yêu cầu mua, việc chờ Chủ HTX của bảng điều hành). Ghi tên nguồn lỗi để màn cho tải lại.
 * Sản lượng, doanh thu, công nợ thương lái chưa có API nên chưa hiện (docs/owner-features.md).
 */
export type OwnerSummary = {
  stats: Stat[];
  tasks: Task[];
  failedSources: string[];
};

export type ReceiptSearch = {
  page: {
    total: number;
  };
};

/** Loại việc chờ Chủ HTX quyết của `GET api/dashboard` (`PendingTaskKinds`): yêu cầu mua chờ phản hồi, khiếu nại chờ phản hồi, yêu cầu của nhân viên chờ duyệt. */
export type PendingTaskKind = "PurchaseRequest" | "QualityClaim" | "EmployeeRequest";

/** Một nhóm việc chờ Chủ HTX: số bản ghi đang chờ. Nhãn từng bản ghi của máy chủ bằng tiếng Anh nên app không dùng. */
export type PendingTaskGroup = {
  kind: PendingTaskKind;
  count: number;
};

/** Phần của bảng điều hành (`GET api/dashboard`, FARM-06) mà Tổng quan dùng: việc chờ Chủ HTX quyết, tính trên cả HTX. */
export type OperationsDashboard = {
  pendingTasks: {
    total: number;
    groups: PendingTaskGroup[];
  };
};
