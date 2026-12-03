import type { Paged } from "@/models/Pagination";

/**
 * Cân tại cảng theo phiếu cân (chốt 03/12/2026, OMTS-223): một lô thu hoạch có một hay nhiều phiếu cân, mỗi phiếu cho tối đa một đơn hàng. Cân từng lồng,
 * mỗi lồng lưu ngay lên server, xong bấm "Hoàn tất" để phiếu lấy tổng kg các lồng; kg cân của lô là tổng các phiếu đã hoàn tất. Hợp đồng theo
 * `api/harvest-lots/{lotId}/sheets` của backend. Số kg của HTX có thể là null ở phía thương lái: chưa nhập đủ các lồng HTX đã cân
 * thì chưa thấy (chốt 03/12/2026), nên màn hình luôn chịu được số bị ẩn.
 */

/** Một lồng đã cân. `number` là lồng thứ mấy trên phiếu cân của nó; xóa hay chuyển một lồng thì số đó trống lại. `kg` null: số đang bị ẩn. */
export type LotCage = {
  id: string;
  number: number;
  productId: string | null;
  kg: number | null;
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
  cagesKg: number | null;
  weighedKg: number | null;
};

/** Một lồng thương lái tự cân bên cạnh HTX (chốt 24/11/2026, OMTS-227); lồng số N của hai bên phải trùng kg (chốt 03/12/2026). */
export type LotTraderCage = {
  id: string;
  number: number;
  kg: number;
  weighedAt: string;
};

/**
 * Bước của số cân gửi qua lại giữa HTX và thương lái (chốt 02/12/2026); null khi phiếu không có thương lái.
 * - `Weighing`: HTX chưa hoàn tất, hoặc có lồng sửa chưa hoàn tất lại.
 * - `AwaitingTrader`: HTX đã gửi số cân (hoàn tất), chờ thương lái đồng ý hoặc báo lồng sai.
 * - `AwaitingCooperative`: thương lái đã báo lồng cân sai, chờ HTX cân lại hoặc giữ số kèm lý do rồi gửi lại.
 * - `Agreed`: thương lái đã đồng ý số cân hiện tại.
 */
export type WeighingStage = "Weighing" | "AwaitingTrader" | "AwaitingCooperative" | "Agreed";

/** HTX trả lời một lồng bị báo sai: cân lại (`kg` mới) hoặc giữ số (`kg` cũ, `note` là lý do). `kg` 0: lồng không có trên phiếu của HTX (không cân, hoặc đã bỏ). */
export type LotCageDisputeAnswer = {
  kind: "Reweighed" | "Kept";
  kg: number | null;
  note: string | null;
  answeredAt: string;
};

/** Một lồng thương lái báo cân sai ở lần báo `round`: kg của HTX lúc báo (0: HTX chưa cân lồng đó), kg và ghi chú của thương lái, câu trả lời của HTX (null khi chưa trả lời). */
export type LotCageDispute = {
  id: string;
  round: number;
  cageNumber: number;
  cooperativeKg: number | null;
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
 * Phiếu cân đã chốt (chốt 03/12/2026): hai bên khóa. `onBehalfReason` là lý do khi Chủ HTX chốt hộ, null khi chốt sau khi thương lái đồng ý.
 */
export type WeighingClosure = {
  closedAt: string;
  onBehalfReason?: string | null;
};

/**
 * Một phiếu cân của lô, chung cho nhân viên (`api/harvest-lots/{lotId}/sheets/{sheetId}/cages`) và thương lái (`api/me/weighings/{sheetId}`).
 * `salesOrderId` null: phiếu của hàng chưa gắn đơn. `needsCompleting`: các lồng khác lần hoàn tất trước (chưa hoàn tất, hoặc đã sửa, chuyển sau đó). `traderName` null:
 * phiếu không có thương lái (chưa gắn đơn, khách không có tài khoản), không cần đồng ý và không có cột thương lái. `agreement` null khi chưa đồng ý, hoặc thỏa thuận cũ
 * không còn khớp lần hoàn tất hiện tại. `canAgree` chỉ có ở phía thương lái.
 * Server còn gửi `cageSlots` cho bản cũ (số lồng đã thu của cả lô, không phải của phiếu): không dùng, số ô mở sẵn tính ở `sheetSlots`.
 */
export type WeighingSheetView = {
  sheetId: string;
  /** 1, 2, … trong lô. */
  sheetNumber: number;
  /** Mã lô kèm "-P{số}". */
  sheetCode: string;
  salesOrderId: string | null;
  orderCode: string | null;
  customerCode: string | null;
  customerName: string | null;
  /** Phiếu đã có hóa đơn: không đổi gì trên phiếu nữa. */
  invoiced: boolean;
  /** Phiếu đã hoàn tất ít nhất một lần: chỉ Chủ HTX chuyển được lồng. */
  completed: boolean;
  /** Chủ HTX, phiếu chưa có hóa đơn, lô chưa đóng: gắn, đổi, gỡ đơn, xóa phiếu. */
  canChangeOrder: boolean;
  /** Được chuyển lồng của phiếu này sang phiếu khác của lô. */
  canMoveCages: boolean;
  lotId: string;
  lotCode: string;
  statusId: number;
  status: string;
  /** Phiên bản của phiếu (không phải của lô). */
  rowVersion: string;
  /** Số lồng thực tế đã thu của cả lô, nhập lúc ghi nhận thu hoạch. */
  harvestedCages: number;
  estimatedKg: number;
  cages: LotCage[];
  products: LotCageProduct[];
  cagesKg: number | null;
  weighedKg: number | null;
  /** Lúc HTX hoàn tất (gửi) gần nhất; null khi chưa gửi lần nào. Dùng trường này, không dùng `weighedKg`, để biết HTX đã gửi chưa. */
  weighedAt: string | null;
  needsCompleting: boolean;
  /** Nhân viên: được cân lồng của HTX; thương lái: được cân lồng của mình (lô chưa đóng, phiếu chưa có hóa đơn). */
  canEdit: boolean;
  /** Đơn của phiếu thành danh sách không hay một mã. */
  orderCodes: string[];
  traderName: string | null;
  traderCages: LotTraderCage[];
  traderCagesKg: number;
  agreement: LotWeighingAgreement | null;
  needsAgreement: boolean;
  canAgree: boolean;
  /**
   * Yêu cầu mua của đơn chưa được Chủ HTX nhận đơn (chốt 02/12/2026): HTX chưa cân được phiếu này (`canEdit` false ở phía HTX), thương lái vẫn tự cân để đối chiếu.
   * Null khi không còn gì phải chờ.
   */
  awaitingRequestCode: string | null;
  /** Bước của số cân gửi qua lại; null khi phiếu không có thương lái. */
  stage: WeighingStage | null;
  /** Lần báo sai gần nhất (1, 2, …); null khi thương lái chưa báo lần nào. */
  round: number | null;
  /** Các lồng của lần báo sai gần nhất, theo số lồng; rỗng khi chưa có. */
  disputes: LotCageDispute[];
  /** Chỉ phía thương lái: báo lồng cân sai được lúc này (cùng điều kiện với `canAgree`). */
  canDispute: boolean;
  /** Kg đơn đặt của loại hàu trong lô; null khi phiếu chưa gắn đơn. */
  orderKg: number | null;
  /** Người hoàn tất phiếu gần nhất. */
  weighedByName: string | null;
  /*
   * Các trường của luật khớp lồng và chốt phiếu (chốt 03/12/2026): server bản cũ chưa gửi (undefined) thì màn hình chạy như trước, không có nút chốt.
   */
  /** Chỉ phía thương lái: kg của HTX đang ẩn vì thương lái chưa nhập đủ các lồng HTX đã cân. */
  cooperativeKgHidden?: boolean;
  /** Số các lồng hai bên chưa khớp: một bên thiếu, hoặc khác kg; rỗng khi kg đang ẩn hoặc phiếu không có thương lái. */
  mismatchedCages?: number[];
  /** Phiếu đã chốt; null khi chưa chốt. */
  closure?: WeighingClosure | null;
  /** Chủ HTX: chốt được vì hai bên khớp và thương lái đã đồng ý. */
  canClose?: boolean;
  /** Chủ HTX: chốt hộ được kèm lý do, kể cả khi còn lệch. */
  canCloseOnBehalf?: boolean;
  /** Chủ HTX: phiếu đã chốt mở lại được kèm lý do. */
  canReopen?: boolean;
};

/** Một phiếu trong danh sách phiếu cân của lô. */
export type WeighingSheetRow = {
  sheetId: string;
  number: number;
  code: string;
  salesOrderId: string | null;
  orderCode: string | null;
  customerCode: string | null;
  customerName: string | null;
  cageCount: number;
  cagesKg: number | null;
  traderCageCount: number;
  weighedKg: number | null;
  weighedAt: string | null;
  needsCompleting: boolean;
  completed: boolean;
  agreed: boolean;
  needsAgreement: boolean;
  invoiced: boolean;
  stage: WeighingStage | null;
  rowVersion: string;
  orderKg: number | null;
  weighedByName: string | null;
  /** Phiếu đã chốt; server bản cũ chưa gửi. Danh sách chỉ có cờ này, giờ chốt và lý do chốt hộ (`closure`) nằm ở chi tiết phiếu. */
  closed?: boolean;
};

/** Các phiếu cân của một lô (`GET api/harvest-lots/{lotId}/sheets`) và số đếm của cả lô. Mọi phiếu cộng lại không cân quá `harvestedCages` lồng. */
export type LotWeighingSummary = {
  lotId: string;
  lotCode: string;
  statusId: number;
  status: string;
  harvestedCages: number;
  weighedCages: number;
  cagesDifference: number;
  cagesKg: number | null;
  weighedKg: number | null;
  /** Chủ HTX, lô chưa đóng: tạo phiếu cân cho một đơn. */
  canCreateOrderSheet: boolean;
  /** Được cân lô, và tạo phiếu cho hàng chưa gắn đơn. */
  canWeigh: boolean;
  sheets: WeighingSheetRow[];
};

/** Màn lưới lồng của HTX: phiếu đang mở và các phiếu khác của lô (số lồng còn lại của lô, phiếu nhận lồng chuyển). */
export type SheetScreen = {
  sheet: WeighingSheetView;
  lot: LotWeighingSummary;
};

/** Tạo phiếu cân. Không gửi đơn: phiếu cho hàng chưa gắn đơn, server trả phiếu đang có nếu đã có một phiếu như vậy. */
export type CreateWeighingSheet = {
  salesOrderId?: string;
};

/** Gắn, đổi (`salesOrderId`) hoặc gỡ (null) đơn của phiếu; phiên bản của phiếu. */
export type ChangeSheetOrder = {
  salesOrderId: string | null;
  rowVersion: string;
};

/** Cân một lồng. Không gửi sản phẩm: server lấy loại hàu của lô. `number` là lồng đang cân. `clientOperationId` giữ nguyên khi gửi lại sau lỗi mạng để server không cân trùng. */
export type AddLotCage = {
  kg: number;
  number: number;
  clientOperationId: string;
};

/** Chuyển một lồng sang phiếu khác của lô: lồng nhận số trống kế tiếp ở phiếu đó. */
export type MoveLotCage = {
  moveToSheetId: string;
};

/** Phiếu cân của bên nào: nhân viên HTX hay thương lái. */
export type WeighingSide = "cooperative" | "trader";

/**
 * Một thao tác ghi lồng chưa lưu xong: thêm lồng, sửa kg hoặc xóa một lồng. Mọi thao tác ghi của một phiếu cân đi qua cùng một hàng đợi nên server nhận
 * theo đúng thứ tự người dùng làm. `lotId` và `sheetId` nằm ngay trong thao tác để không bao giờ gửi nhầm sang phiếu khác. Mã `operationId` giữ nguyên qua các lần gửi lại.
 */
export type PendingCage = {
  operationId: string;
  lotId: string;
  sheetId: string;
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
export type NewCageWrite = Pick<PendingCage, "lotId" | "sheetId" | "kind" | "cageId" | "number" | "kg">;

/** Kết quả phân loại một lỗi khi ghi lồng. `refused`: server từ chối vì phiếu hay lô đã khác (409), phiếu trên màn cần đọc lại. */
export type CageWriteFailure = { text: string; uncertain: boolean; numberRejected: boolean; notFound: boolean; refused: boolean };

/** Một lồng trên bảng đối chiếu: id để mở sửa, `number` là lồng thứ mấy, kg đã cân (null: số đang bị ẩn). */
export type CompareCage = { id: string; number: number; kg: number | null };

/**
 * Một dòng của lưới phiếu cân: lồng số N của bên đang cân (`own`) cạnh lồng số N của bên kia (`other`). `kg` là số đang hiện ở ô của bên đang cân: số đang
 * lưu nếu có, không thì số đã lưu, null khi trống hoặc bị ẩn. `write` là thao tác chưa lưu xong của lồng. `note` rỗng khi khớp,
 * khi cả hai bên chưa cân, hoặc khi chưa tới lúc báo thiếu. `mismatched`: server báo lồng này chưa khớp. `mark` là dòng chữ của lồng vừa bị báo sai hay vừa được trả lời.
 */
export type CageGridRow = {
  number: number;
  own: CompareCage | null;
  other: CompareCage | null;
  kg: number | null;
  write: PendingCage | null;
  note: string;
  mismatched: boolean;
  mark: string;
};

/** Số đang gõ ở một ô mà chưa lưu: `weighed` là ô đã có lồng lúc bắt đầu gõ, `base` là số đã lưu lúc đó (null: ô trống, hoặc số bị ẩn), `error` là lý do chưa lưu được. */
export type CageDraft = { text: string; weighed: boolean; base: number | null; error: string };

export type UpdateLotCage = {
  kg: number;
};

/** Lý do HTX giữ số, không cân, hay bỏ một lồng bị báo sai (bắt buộc khi kg không đổi hoặc lồng không có trên phiếu). */
export type WeighingAnswer = {
  cageNumber: number;
  note: string | null;
};

/**
 * "Hoàn tất" phiếu cân: phiên bản của phiếu. Phiếu có thương lái thì hoàn tất là gửi số cân cho thương lái; khi thương lái đã báo lồng sai,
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

/** "Báo lồng cân sai" của thương lái: phiên bản của phiếu và các lồng sai. */
export type DisputeLotWeighing = {
  rowVersion: string;
  cages: DisputeCage[];
};

/** "Đồng ý số cân" của thương lái: phiên bản của phiếu; HTX vừa hoàn tất lại thì server trả 409 MSG06. */
export type AgreeLotWeighing = {
  rowVersion: string;
};

/** "Chốt phiếu cân" của Chủ HTX; `onBehalf` kèm `reason` (bắt buộc, tối đa 500 ký tự) là chốt hộ thương lái. Phiên bản của phiếu. */
export type CloseLotWeighing = {
  rowVersion: string;
  onBehalf?: boolean;
  reason?: string;
};

/** "Mở lại phiếu cân" của Chủ HTX: lý do bắt buộc; sự đồng ý của thương lái bị hủy. */
export type ReopenLotWeighing = {
  rowVersion: string;
  reason: string;
};

export type LotWeighed = {
  lot: { id: string; lotCode: string; weighedKg: number | null; statusId: number; status: string };
  sheet: WeighingSheetView;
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
  /** Bước cần HTX làm nhất trong các phiếu có thương lái của lô; null khi không phiếu nào có thương lái. */
  weighingStage: WeighingStage | null;
  sheetCount: number;
  /** Số phiếu đã hoàn tất và không có lồng sửa sau đó. */
  completedSheetCount: number;
};

/** Bộ lọc của danh sách cân tại cảng: chờ cân, đang bị thương lái báo sai, đã cân. */
export type WeighingLotFilter = "waiting" | "disputed" | "weighed";

export type WeighingLotPage = Paged<WeighingLotRow>;

/** Một phiếu trong "Phiếu cân của tôi" (`GET api/me/weighings`): mở bằng `sheetId`; lồng HTX và lồng thương lái đã cân, số HTX đã gửi và việc đồng ý. */
export type TraderWeighingRow = {
  sheetId: string;
  sheetCode: string;
  sheetNumber: number;
  lotId: string;
  lotCode: string;
  harvestedAt: string;
  orderCode: string | null;
  customerName: string | null;
  orderCodes: string[];
  productName: string | null;
  cageCount: number;
  cagesKg: number | null;
  traderCageCount: number;
  traderCagesKg: number;
  weighedKg: number | null;
  /** Null: HTX chưa gửi số cân. */
  weighedAt: string | null;
  statusId: number;
  status: string;
  agreed: boolean;
  needsAgreement: boolean;
  invoiced: boolean;
  stage: WeighingStage | null;
  /** Như `WeighingSheetRow`. Phiếu đã chốt thì `agreed` cũng true, kể cả khi chốt hộ: luôn xét `closed` trước. */
  closed?: boolean;
};

export type TraderWeighingPage = Paged<TraderWeighingRow>;
