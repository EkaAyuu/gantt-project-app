import { describe, expect, it } from "vitest";
import {
  createCalendar,
  eachWorkingDay,
  formatWeekendDays,
  isWorkingDay,
  nextWorkingDay,
  parseWeekendDays,
  shiftWorkingDays,
  validateWeekendDays,
  workingDaysBetween,
} from "./calendar.js";

const calendar = createCalendar();

describe("isWorkingDay", () => {
  it("menganggap Sabtu dan Minggu bukan hari kerja", () => {
    expect(isWorkingDay(calendar, "2026-10-23")).toBe(true); // Jumat
    expect(isWorkingDay(calendar, "2026-10-24")).toBe(false); // Sabtu
    expect(isWorkingDay(calendar, "2026-10-25")).toBe(false); // Minggu
    expect(isWorkingDay(calendar, "2026-10-26")).toBe(true); // Senin
  });

  it("menganggap hari libur bukan hari kerja", () => {
    const withHoliday = createCalendar({ holidays: ["2026-10-26"] });
    expect(isWorkingDay(withHoliday, "2026-10-26")).toBe(false);
  });
});

describe("nextWorkingDay", () => {
  it("mengembalikan tanggal itu sendiri bila hari kerja", () => {
    expect(nextWorkingDay(calendar, "2026-10-23")).toBe("2026-10-23");
  });

  it("maju ke hari kerja berikutnya dari akhir pekan", () => {
    expect(nextWorkingDay(calendar, "2026-10-24")).toBe("2026-10-26");
    expect(nextWorkingDay(calendar, "2026-10-25")).toBe("2026-10-26");
  });

  it("melewati hari libur", () => {
    const withHoliday = createCalendar({ holidays: ["2026-10-26"] });
    expect(nextWorkingDay(withHoliday, "2026-10-24")).toBe("2026-10-27");
  });
});

describe("shiftWorkingDays", () => {
  it("menggeser maju hanya melewati hari kerja", () => {
    expect(shiftWorkingDays(calendar, "2026-10-23", 0)).toBe("2026-10-23");
    expect(shiftWorkingDays(calendar, "2026-10-23", 1)).toBe("2026-10-26");
    expect(shiftWorkingDays(calendar, "2026-10-23", 2)).toBe("2026-10-27");
  });

  it("menggeser mundur", () => {
    expect(shiftWorkingDays(calendar, "2026-10-26", -1)).toBe("2026-10-23");
    expect(shiftWorkingDays(calendar, "2026-10-28", -3)).toBe("2026-10-23");
  });

  it("melewati hari libur saat menggeser", () => {
    const withHoliday = createCalendar({ holidays: ["2026-10-26"] });
    expect(shiftWorkingDays(withHoliday, "2026-10-23", 2)).toBe("2026-10-28");
  });

  it("menolak tanggal awal yang bukan hari kerja", () => {
    expect(() => shiftWorkingDays(calendar, "2026-10-24", 1)).toThrow(RangeError);
  });
});

describe("workingDaysBetween", () => {
  it("menghitung hari kerja secara inklusif", () => {
    expect(workingDaysBetween(calendar, "2026-10-23", "2026-10-23")).toBe(1);
    expect(workingDaysBetween(calendar, "2026-10-23", "2026-10-27")).toBe(3);
    expect(workingDaysBetween(calendar, "2026-10-19", "2026-10-23")).toBe(5);
    expect(workingDaysBetween(calendar, "2026-10-19", "2026-10-25")).toBe(5);
  });

  it("mengembalikan 0 bila rentang terbalik", () => {
    expect(workingDaysBetween(calendar, "2026-10-27", "2026-10-23")).toBe(0);
  });
});

describe("eachWorkingDay", () => {
  it("hanya mengembalikan hari kerja", () => {
    expect(eachWorkingDay(calendar, "2026-10-23", "2026-10-27")).toEqual([
      "2026-10-23",
      "2026-10-26",
      "2026-10-27",
    ]);
  });
});

describe("validasi dan konversi akhir pekan", () => {
  it("menolak hari di luar 0-6 dan tujuh hari sekaligus", () => {
    expect(() => validateWeekendDays([0, 7])).toThrow(RangeError);
    expect(() => validateWeekendDays([-1])).toThrow(RangeError);
    expect(() => validateWeekendDays([0, 1, 2, 3, 4, 5, 6])).toThrow(RangeError);
  });

  it("menerima akhir pekan kosong", () => {
    const noWeekend = createCalendar({ weekendDays: [] });
    expect(isWorkingDay(noWeekend, "2026-10-25")).toBe(true);
  });

  it("membaca dan menulis kolom weekendDays", () => {
    expect(parseWeekendDays("0,6")).toEqual([0, 6]);
    expect(parseWeekendDays("6,0")).toEqual([0, 6]);
    expect(parseWeekendDays(" 5 ")).toEqual([5]);
    expect(formatWeekendDays([6, 0])).toBe("0,6");
  });

  it("menolak kolom weekendDays yang berisi tujuh hari", () => {
    expect(() => parseWeekendDays("0,1,2,3,4,5,6")).toThrow(RangeError);
  });
});
