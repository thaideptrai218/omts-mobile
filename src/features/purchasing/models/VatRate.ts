/** Một thuế suất GTGT của HTX (`GET api/vat-rates`). `percent` null là không chịu thuế (KCT). */
export type VatRate = {
  id: string;
  name: string;
  percent: number | null;
  /** Thuế suất vật tư mới nhận khi không chọn. */
  isDefault: boolean;
  active: boolean;
};
