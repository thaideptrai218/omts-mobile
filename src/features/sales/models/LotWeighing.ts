import type { Paged } from "@/models/Pagination";

/**
 * Cân tại cảng từng lồng (chốt 24/11/2026, OMTS-227): mỗi lần thu hàng cho một đơn là một lô thu hoạch, cân từng lồng, mỗi lồng lưu ngay lên server,
 * xong bấm "Hoàn tất" để lô lấy tổng kg các lồng. Hợp đồng theo `api/harvest-lots/{id}/cages` và `api/harvest-lots/{id}/weigh` của backend.
 */

/** Một lồng đã cân. `number` là lồng thứ mấy trên phiếu cân: 1 … `cageSlots`, hoặc lớn hơn khi thừa lồng so với số đã thu; xóa một lồng thì số đó trống lại. */
export type LotCage = {
  id: string;
  number: number;
  productId: string | null;
  kg: number;
  weighedAt: string;
};

/** Dòng sản phẩm của lô trên phiếu cân (lô chỉ có một loại hàu). */
export type LotCageProduct = {
  lineNumber: number;
  productId: string;
  productCode: string;
  productName: string;
  harvestedCages: number;
  weighedCages: number;
  cagesKg: number;
  weighedKg: number | null;
};

/** Một lồng thương lái tự cân bên cạnh HTX (chốt 24/11/2026, OMTS-227); lồng số N đối chiếu với lồng số N của HTX, số của HTX mới là số chính thức. */
export type LotTraderCage = {
  id: string;
  number: number;
  kg: number;
  weighedAt: string;
};

/**
 * Bước của số cân gửi qua lại giữa HTX và thương lái (chốt 02/12/2026); null khi lô không có thương lái.
 * - `Weighing`: HTX chưa hoàn tất, hoặc có lồng sửa chưa hoàn tất lại.
 * - `AwaitingTrader`: HTX đã gửi số cân (hoàn tất), chờ thương lái đồng ý hoặc báo lồng sai.
 * - `AwaitingCooperative`: thương lái đã báo lồng cân sai, chờ HTX cân lại hoặc giữ số kèm lý do rồi gửi lại.
 * - `Agreed`: thương lái đã đồng ý số cân hiện tại.
 */
export type WeighingStage = "Weighing" | "AwaitingTrader" | "AwaitingCooperative" | "Agreed";

/** HTX trả lời một lồng bị báo sai: cân lại (`kg` mới) hoặc giữ số (`kg` cũ, `note` là lý do). `kg` 0: lồng không có trên phiếu của HTX (không cân, hoặc đã bỏ). */
export type LotCageDisputeAnswer = {
  kind: "Reweighed" | "Kept";
  kg: number;
  note: string | null;
  answeredAt: string;
};

/** Một lồng thương lái báo cân sai ở lần báo `round`: kg của HTX lúc báo (0: HTX chưa cân lồng đó), kg và ghi chú của thương lái, câu trả lời của HTX (null khi chưa trả lời). */
export type LotCageDispute = {
  id: string;
  round: number;
  cageNumber: number;
  cooperativeKg: number;
  traderKg: number;
  traderNote: string | null;
  reportedAt: string;
  answer: LotCageDisputeAnswer | null;
};

/** Thương lái đã đồng ý số cân của lần hoàn tất hiện tại: kg HTX đã chốt và lúc đồng ý. */
export type LotWeighingAgreement = {
  agreedAt: string;
  agreedKg: number;
};

/**
 * Phiếu cân của một lô, chung cho nhân viên (`api/harvest-lots/{id}/cages`) và thương lái (`api/me/weighings/{id}`).
 * `needsCompleting`: các lồng khác lần hoàn tất trước (chưa hoàn tất, hoặc đã sửa sau đó). `traderName` null: lô không có thương lái
 * (khách vãng lai, lô ngoài kế hoạch, kế hoạch phục vụ đơn của nhiều thương lái), không cần đồng ý và không có cột thương lái.
 * `agreement` null khi chưa đồng ý, hoặc thỏa thuận cũ không còn khớp lần hoàn tất hiện tại. `canAgree` chỉ có ở phía thương lái.
 */
export type LotWeighingSheet = {
  /**
   * Số lồng thực tế đã thu, nhập lúc ghi nhận thu hoạch (không phải số lồng trong đơn): phiếu cân mở sẵn Lồng 1 … `cageSlots` ở mỗi bên. Cân thiếu hay thừa
   * so với số này đều được (chốt 02/12/2026), nhưng luôn báo thiếu, thừa lồng nào.
   */
  cageSlots: number;
  lotId: string;
  lotCode: string;
  statusId: number;
  status: string;
  rowVersion: string;
  harvestedCages: number;
  estimatedKg: number;
  cages: LotCage[];
  products: LotCageProduct[];
  cagesKg: number;
  weighedKg: number | null;
  weighedAt: string | null;
  needsCompleting: boolean;
  /** Nhân viên: được cân lồng của HTX; thương lái: được cân lồng của mình (lô chưa đóng). */
  canEdit: boolean;
  /** Các đơn chưa hủy mà kế hoạch của lô phục vụ; rỗng khi lô ngoài kế hoạch. */
  orderCodes: string[];
  traderName: string | null;
  traderCages: LotTraderCage[];
  traderCagesKg: number;
  agreement: LotWeighingAgreement | null;
  needsAgreement: boolean;
  canAgree: boolean;
  /** Bước của số cân gửi qua lại; null khi lô không có thương lái. */
  stage: WeighingStage | null;
  /** Lần báo sai gần nhất (1, 2, …); null khi thương lái chưa báo lần nào. */
  round: number | null;
  /** Các lồng của lần báo sai gần nhất, theo số lồng; rỗng khi chưa có. */
  disputes: LotCageDispute[];
  /** Chỉ phía thương lái: báo lồng cân sai được lúc này (cùng điều kiện với `canAgree`). */
  canDispute: boolean;
  /**
   * Yêu cầu mua của đơn chưa được Chủ HTX nhận đơn (chốt 02/12/2026): HTX chưa cân được lô này (`canEdit` false ở phía HTX), thương lái vẫn tự cân để đối chiếu.
   * Null khi không còn gì phải chờ; server cũ không gửi trường này.
   */
  awaitingRequestCode?: string | null;
};


/**
 * Phiếu cân đúng như server trả. Bản cũ của server chưa có `cageSlots` và các trường của luồng báo sai; service điền số lồng từ số lồng lúc thu
 * và suy ra bước của lô trước khi đưa cho màn hình.
 */
export type LotWeighingSheetResponse = Omit<LotWeighingSheet, "cageSlots" | "stage" | "round" | "disputes" | "canDispute"> & {
  cageSlots?: number | null;
  stage?: WeighingStage | null;
  round?: number | null;
  disputes?: LotCageDispute[] | null;
  canDispute?: boolean | null;
};

/**
 * Cân một lồng. Không gửi sản phẩm: server lấy loại hàu của lô. `number` là lồng đang cân; lớn hơn `cageSlots` là lồng thừa so với số đã thu.
 * `clientOperationId` giữ nguyên khi gửi lại sau lỗi mạng để server không cân trùng.
 */
export type AddLotCage = {
  kg: number;
  number: number;
  clientOperationId: string;
};

/** Phiếu cân của bên nào: nhân viên HTX (`api/harvest-lots/{id}/cages`) hay thương lái (`api/me/weighings/{id}/cages`). */
export type WeighingSide = "cooperative" | "trader";

/**
 * Một thao tác ghi lồng chưa lưu xong: thêm lồng, sửa kg hoặc xóa một lồng. Mọi thao tác ghi của một phiếu cân đi qua cùng một hàng đợi nên server nhận
 * theo đúng thứ tự người dùng làm. `lotId` nằm ngay trong thao tác để không bao giờ gửi nhầm sang lô khác. Mã `operationId` giữ nguyên qua các lần gửi lại.
 */
export type PendingCage = {
  operationId: string;
  lotId: string;
  kind: "add" | "update" | "remove";
  /** Lồng cần sửa hoặc xóa; null khi thêm lồng. */
  cageId: string | null;
  /** Lồng thứ mấy: lồng đang cân (thêm), hoặc lồng đang sửa/xóa. */
  number: number;
  /** kg của lồng (thêm, sửa); khi xóa là kg của lồng bị xóa, chỉ để hiện. */
  kg: number;
  status: "saving" | "failed";
  /** Lý do lỗi bằng tiếng Việt khi `status` là "failed". */
  error: string;
  /** Lỗi do không nhận được câu trả lời (mất mạng, quá giờ, lỗi máy chủ): lồng có thể đã lưu rồi. Gửi lại cùng mã thì server không cân trùng. */
  uncertain: boolean;
};

/** Thao tác người dùng vừa làm, trước khi vào hàng đợi. */
export type NewCageWrite = Pick<PendingCage, "lotId" | "kind" | "cageId" | "number" | "kg">;

/** Kết quả phân loại một lỗi khi ghi lồng. */
export type CageWriteFailure = { text: string; uncertain: boolean; numberRejected: boolean; notFound: boolean };

/** Một lồng trên bảng đối chiếu: id để mở sửa, `number` là lồng thứ mấy, kg đã cân. */
export type CompareCage = { id: string; number: number; kg: number };

/**
 * Một dòng của lưới phiếu cân: lồng số N của bên đang cân (`own`) cạnh lồng số N của bên kia (`other`). `kg` là số đang hiện ở ô của bên đang cân: số đang
 * lưu nếu có, không thì số đã lưu, null khi trống. `write` là thao tác chưa lưu xong của lồng. `extra`: lồng thừa so với số đã thu. `note` rỗng khi khớp,
 * khi cả hai bên chưa cân, hoặc khi chưa tới lúc báo thiếu. `mark` là dòng chữ của lồng vừa bị báo sai hay vừa được trả lời.
 */
export type CageGridRow = {
  number: number;
  own: CompareCage | null;
  other: CompareCage | null;
  kg: number | null;
  write: PendingCage | null;
  extra: boolean;
  note: string;
  mark: string;
};

/** Số đang gõ ở một ô mà chưa lưu: `base` là số đã lưu lúc bắt đầu gõ (null: ô trống), `error` là lý do chưa lưu được. */
export type CageDraft = { text: string; base: number | null; error: string };

/** Lồng thiếu và thừa của HTX so với số lồng thực tế đã thu. */
export type CageGap = { missing: number[]; extra: number[] };

export type UpdateLotCage = {
  kg: number;
};

/** Lý do HTX giữ số, không cân, hay bỏ một lồng bị báo sai (bắt buộc khi kg không đổi hoặc lồng không có trên phiếu). */
export type WeighingAnswer = {
  cageNumber: number;
  note: string | null;
};

/**
 * "Hoàn tất" phiếu cân: phiên bản của lô đọc từ phiếu cân. Lô có thương lái thì hoàn tất là gửi số cân cho thương lái; khi thương lái đã báo lồng sai,
 * `answers` mang lý do của các lồng HTX giữ số.
 */
export type CompleteLotWeighing = {
  rowVersion: string;
  answers?: WeighingAnswer[];
};

/** Một lồng thương lái báo cân sai, hoặc báo HTX chưa cân: số kg thương lái cân được (bắt buộc) và ghi chú. */
export type DisputeCage = {
  number: number;
  kg: number;
  note: string | null;
};

/** "Báo lồng cân sai" của thương lái: phiên bản của lô đọc từ phiếu cân và các lồng sai. */
export type DisputeLotWeighing = {
  rowVersion: string;
  cages: DisputeCage[];
};

/** "Đồng ý số cân" của thương lái: phiên bản của lô đọc từ phiếu cân; HTX vừa hoàn tất lại thì server trả 409 MSG06. */
export type AgreeLotWeighing = {
  rowVersion: string;
};

export type LotWeighed = {
  lot: { id: string; lotCode: string; weighedKg: number | null; statusId: number; status: string };
  message: string;
  messageCode: string;
};

/** Một lô trong danh sách cân tại cảng (`GET api/harvest-lots`). */
export type WeighingLotRow = {
  id: string;
  lotCode: string;
  harvestedAt: string;
  zoneCode: string;
  raftCode: string;
  products: { productId: string; code: string; name: string }[];
  cageCount: number;
  estimatedKg: number;
  weighedKg: number | null;
  weighedAt: string | null;
  statusId: number;
  status: string;
  harvestPlan: { id: string; code: string } | null;
  /** Bước của số cân gửi qua lại; null khi lô không có thương lái, server cũ chưa gửi. */
  weighingStage?: WeighingStage | null;
};

/** Bộ lọc của danh sách cân tại cảng: chờ cân, đang bị thương lái báo sai, đã cân. */
export type WeighingLotFilter = "waiting" | "disputed" | "weighed";

export type WeighingLotPage = Paged<WeighingLotRow>;

/** Một lô trong "Phiếu cân của tôi" (`GET api/me/weighings`): lồng HTX và lồng thương lái đã cân, số HTX đã chốt và việc đồng ý. */
export type TraderWeighingRow = {
  lotId: string;
  lotCode: string;
  harvestedAt: string;
  orderCodes: string[];
  productName: string | null;
  cageCount: number;
  cagesKg: number;
  traderCageCount: number;
  traderCagesKg: number;
  /** Null: HTX chưa hoàn tất phiếu cân. */
  weighedKg: number | null;
  weighedAt: string | null;
  statusId: number;
  status: string;
  agreed: boolean;
  needsAgreement: boolean;
  /** Bước của số cân gửi qua lại; server cũ chưa gửi thì suy ra từ `agreed` và `weighedKg`. */
  stage?: WeighingStage | null;
};

export type TraderWeighingPage = Paged<TraderWeighingRow>;
