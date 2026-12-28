import { describe, expect, it } from "vitest";
import {
  addDays,
  compareISODate,
  dayOfWeek,
  eachDate,
  formatISODate,
  isValidISODate,
  maxISODate,
  minISODate,
  parseISODate,
} from "./dates.js";

describe("isValidISODate", () => {
  it("menerima tanggal ISO yang valid", () => {
    expect(isValidISODate("2026-10-23")).toBe(true);
    expect(isValidISODate("2028-02-29")).toBe(true);
  });

  it("menolak format lain dan tanggal yang tidak ada", () => {
    expect(isValidISODate("23-10-2026")).toBe(false);
    expect(isValidISODate("2026-1-5")).toBe(false);
    expect(isValidISODate("2026-02-30")).toBe(false);
    expect(isValidISODate("2026-13-01")).toBe(false);
    expect(isValidISODate("")).toBe(false);
  });
});

describe("parseISODate dan formatISODate", () => {
  it("membaca tanggal sebagai tengah malam UTC", () => {
    const date = parseISODate("2026-10-23");
    expect(date.toISOString()).toBe("2026-10-23T00:00:00.000Z");
    expect(date.getUTCDay()).toBe(5);
  });

  it("bolak-balik tanggal tanpa bergeser satu hari", () => {
    expect(formatISODate(parseISODate("2026-01-01"))).toBe("2026-01-01");
    expect(formatISODate(parseISODate("2026-12-31"))).toBe("2026-12-31");
  });

  it("melempar RangeError untuk tanggal tidak valid", () => {
    expect(() => parseISODate("2026-02-30")).toThrow(RangeError);
  });
});

describe("addDays", () => {
  it("menambah hari biasa", () => {
    expect(addDays("2026-10-23", 1)).toBe("2026-10-24");
  });

  it("melewati batas bulan dan tahun", () => {
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("menolak jumlah hari bukan bilangan bulat", () => {
    expect(() => addDays("2026-10-23", 1.5)).toThrow(RangeError);
  });
});

describe("dayOfWeek", () => {
  it("memakai 0 = Minggu sampai 6 = Sabtu", () => {
    expect(dayOfWeek("2026-10-19")).toBe(1); // Senin
    expect(dayOfWeek("2026-10-23")).toBe(5); // Jumat
    expect(dayOfWeek("2026-10-24")).toBe(6); // Sabtu
    expect(dayOfWeek("2026-10-25")).toBe(0); // Minggu
  });
});

describe("compareISODate, minISODate, maxISODate", () => {
  it("membandingkan secara kronologis", () => {
    expect(compareISODate("2026-10-19", "2026-10-20")).toBe(-1);
    expect(compareISODate("2026-10-20", "2026-10-20")).toBe(0);
    expect(compareISODate("2026-10-21", "2026-10-20")).toBe(1);
    expect(minISODate("2026-10-20", "2026-10-19")).toBe("2026-10-19");
    expect(maxISODate("2026-10-20", "2026-10-19")).toBe("2026-10-20");
  });
});

describe("eachDate", () => {
  it("mengembalikan tanggal inklusif", () => {
    expect(eachDate("2026-10-23", "2026-10-27")).toEqual([
      "2026-10-23",
      "2026-10-24",
      "2026-10-25",
      "2026-10-26",
      "2026-10-27",
    ]);
  });

  it("mengembalikan daftar kosong bila rentang terbalik", () => {
    expect(eachDate("2026-10-27", "2026-10-23")).toEqual([]);
  });
});
