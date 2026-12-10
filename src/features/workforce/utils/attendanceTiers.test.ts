import { describe, expect, it } from "vitest";
import { congText, durationText, roundedShiftTiers, sameTiers, shiftsFor, tiersName } from "./attendanceTiers";

describe("roundedShiftTiers", () => {
  const tiers = roundedShiftTiers();

  it("ca 3 giờ: lẻ từ nửa ca trở lên tính thêm một ca, dưới nửa ca thì bỏ", () => {
    expect(shiftsFor(tiers, 60)).toBe(0);
    expect(shiftsFor(tiers, 89)).toBe(0);
    expect(shiftsFor(tiers, 90)).toBe(1);
    expect(shiftsFor(tiers, 180)).toBe(1);
    expect(shiftsFor(tiers, 269)).toBe(1);
    expect(shiftsFor(tiers, 270)).toBe(2);
    expect(shiftsFor(tiers, 420)).toBe(2);
    // 7 giờ 30 phút là 2,5 ca: tròn lên 3 (chủ dự án chốt 09/12/2026).
    expect(shiftsFor(tiers, 450)).toBe(3);
    expect(shiftsFor(tiers, 540)).toBe(3);
  });

  it("đúng quy tắc của máy chủ: nối liền nhau, mức cuối để mở, công tăng dần và không quá 24 giờ", () => {
    expect(tiers[0].fromMinutes).toBe(90);
    tiers.forEach((t, i) => {
      if (i > 0) expect(t.fromMinutes).toBe(tiers[i - 1].toMinutes);
      expect(t.toMinutes === null).toBe(i === tiers.length - 1);
      expect(t.shifts).toBe(i + 1);
      expect(t.fromMinutes).toBeLessThanOrEqual(24 * 60);
    });
    expect(shiftsFor(tiers, 24 * 60)).toBe(8);
  });

  it("ca 4 giờ bắt đầu từ 2 giờ", () => {
    const four = roundedShiftTiers(240);
    expect(shiftsFor(four, 119)).toBe(0);
    expect(shiftsFor(four, 120)).toBe(1);
    expect(shiftsFor(four, 360)).toBe(2);
  });
});

describe("tiersName", () => {
  it("gọi tên bảng tròn theo ca, bảng mặc định và bảng riêng", () => {
    expect(tiersName(roundedShiftTiers())).toBe("Tròn theo ca 3 giờ");
    const defaults = [
      { fromMinutes: 75, toMinutes: 165, shifts: 0.5 }, { fromMinutes: 165, toMinutes: 255, shifts: 1 }, { fromMinutes: 255, toMinutes: 345, shifts: 1.5 },
      { fromMinutes: 345, toMinutes: 435, shifts: 2 }, { fromMinutes: 435, toMinutes: 525, shifts: 2.5 }, { fromMinutes: 525, toMinutes: 615, shifts: 3 },
      { fromMinutes: 615, toMinutes: 705, shifts: 3.5 }, { fromMinutes: 705, toMinutes: null, shifts: 4 },
    ];
    expect(tiersName(defaults)).toBe("Bảng mặc định (làm tròn xuống nửa công)");
    expect(tiersName([{ fromMinutes: 0, toMinutes: null, shifts: 1 }])).toBe("Bảng riêng, 1 mức");
  });

  it("so hai bảng theo từng mức", () => {
    expect(sameTiers(roundedShiftTiers(), roundedShiftTiers(180))).toBe(true);
    expect(sameTiers(roundedShiftTiers(), roundedShiftTiers(240))).toBe(false);
  });
});

describe("durationText, congText", () => {
  it("viết giờ làm bằng giờ và phút, công có phần lẻ bằng dấu phẩy", () => {
    expect(durationText(45)).toBe("45 phút");
    expect(durationText(180)).toBe("3 giờ");
    expect(durationText(270)).toBe("4 giờ 30 phút");
    expect(congText(0.5)).toBe("0,5 công");
    expect(congText(3)).toBe("3 công");
  });
});
