import type { OriginState } from "@/models/OriginState";

/** Trạng thái trang truy xuất: có lô để hiện, hóa đơn chưa có lô nào công bố, hoặc hóa đơn đã hủy (chỉ còn thông tin HTX). */
export type ProvenanceStatus = "Ok" | "NoLots" | "Cancelled";

export type ProvenanceSeeding = {
  seedingDate: string;
  seedItemName: string;
  /** Tên nhà cung cấp giống (không có liên hệ). */
  supplierName: string | null;
  seedLotCode?: string | null;
  receivedDate?: string | null;
  /** Máy chủ chỉ gửi mã số và địa chỉ của nơi cấp giống là tổ chức. */
  supplierTaxCode?: string | null;
  supplierAddress?: string | null;
  laneNumbers?: number[] | null;
};

/** Ảnh thả giống theo ngày. */
export type ProvenanceSeedingPhotos = {
  date: string;
  photoUrls: string[];
};

/** Nhật ký chăm sóc công khai của vụ nuôi. */
export type ProvenanceCare = {
  date: string;
  type: string;
  photoUrls: string[];
};

/** Một lần đo nước, kèm kết quả so với ngưỡng của vùng. */
export type ProvenanceWater = {
  date: string;
  ph: number;
  salinity: number;
  temperature: number;
  withinThreshold: boolean;
};

/** Đợt ươm giống. Ngày hoàn thành có thể chưa có. */
export type ProvenanceNursery = {
  startDate: string;
  completedOn: string | null;
  photoUrls: string[];
  code?: string | null;
  zoneName?: string | null;
};

/** Dữ liệu công khai của vụ nuôi tại bè. */
export type ProvenanceFarm = {
  zoneArea: number | null;
  raftLengthM: number | null;
  raftWidthM: number | null;
  raftLaneCount: number;
  lotLaneCount: number;
  seedings: ProvenanceSeedingPhotos[];
  care: ProvenanceCare[];
  water: ProvenanceWater[];
  nurseries: ProvenanceNursery[];
};

/** Phiếu cân và thời điểm hoàn thành cân có múi giờ. */
export type ProvenanceWeighing = {
  sheetCode: string;
  weighedAt: string;
};

/** Vị trí ghim trên bản đồ: của bè, hoặc của vùng nuôi khi bè chưa có vị trí (BR-ORIGIN-03). */
export type ProvenanceMapPoint = {
  latitude: number;
  longitude: number;
  source: "Raft" | "Zone";
};

/** Nguồn gốc của một lô đã công bố. Không có người mua, nhân viên, giá hay khối lượng. Link ảnh đã ký, dùng được 10 phút. */
export type ProvenanceOrigin = {
  harvestDate: string;
  raftCode: string;
  zoneName: string;
  map: ProvenanceMapPoint | null;
  /** Số ngày từ lần thả giống đầu tiên đến ngày thu hoạch; null khi không tìm được đợt thả giống. */
  daysOfFarming: number | null;
  seedings: ProvenanceSeeding[];
  harvestPhotoUrls: string[];
  raftPhotoUrls: string[];
  farm?: ProvenanceFarm | null;
  weighings?: ProvenanceWeighing[] | null;
};

export type ProvenanceLot = {
  lotCode: string;
  /** Tên các sản phẩm bán từ lô trên hóa đơn này. */
  products: string[];
  originState: OriginState;
  /** Ngày rút thông tin; null khi lô đang công bố. */
  withdrawalDate: string | null;
  /** MSG-ORIGIN-01 bằng ngôn ngữ của trang khi lô đã rút thông tin; null khi lô đang công bố. Không bao giờ có lý do. */
  message: string | null;
  /** Null khi lô đã rút thông tin. */
  origin: ProvenanceOrigin | null;
};

/** Chứng nhận còn hiệu lực hoặc sắp hết hạn của HTX; chứng nhận đã hết hạn không công khai. */
export type ProvenanceCertification = {
  name: string;
  number: string | null;
  issuer: string | null;
  expiryDate: string | null;
  state: "Valid" | "ExpiringSoon";
};

/** Khối hợp tác xã của trang (BR-FARM-09): không có mã số thuế, người đại diện hay chứng nhận đã hết hạn. */
export type ProvenanceCooperative = {
  fullName: string;
  shortName: string | null;
  yearEstablished: number | null;
  officeAddress: string | null;
  phoneNumber: string | null;
  email: string | null;
  website: string | null;
  socialLink: string | null;
  logoUrl: string | null;
  coverPhotoUrl: string | null;
  introduction: string | null;
  certifications: ProvenanceCertification[];
};

/** Giới thiệu một sản phẩm của hóa đơn từ danh mục: tên, mô tả, cỡ vỏ và ảnh; không có giá hay tồn kho. */
export type ProvenanceProduct = {
  name: string;
  description: string | null;
  sizeMinCm: number | null;
  sizeMaxCm: number | null;
  photoUrls: string[];
};

/** Trang truy xuất công khai mà mã QR mở ra (`GET api/public/provenance/{qrToken}`, SCR-ORIGIN-01), cùng dữ liệu trang web đang hiện. */
export type ProvenancePage = {
  language: string;
  status: ProvenanceStatus;
  /** Thông báo của máy chủ khi không có lô để hiện; null khi có lô. */
  message: string | null;
  /** Mã và ngày hóa đơn; null khi hóa đơn đã hủy. */
  invoice: { code: string; date: string } | null;
  cooperative: ProvenanceCooperative;
  lots: ProvenanceLot[];
  productDetails?: ProvenanceProduct[] | null;
};
