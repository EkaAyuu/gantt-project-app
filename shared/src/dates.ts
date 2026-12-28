import type { ISODate } from "./types.js";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Benar bila string berformat `YYYY-MM-DD` dan tanggalnya nyata (mis. 2026-02-30 tidak valid). */
export function isValidISODate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;

  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Ubah `YYYY-MM-DD` menjadi `Date` pada tengah malam UTC. */
export function parseISODate(value: string): Date {
  if (!isValidISODate(value)) {
    throw new RangeError(`Tanggal tidak valid: ${value}`);
  }
  return new Date(
    Date.UTC(
      Number(value.slice(0, 4)),
      Number(value.slice(5, 7)) - 1,
      Number(value.slice(8, 10)),
    ),
  );
}

/** Ubah `Date` menjadi `YYYY-MM-DD` memakai komponen UTC. */
export function formatISODate(date: Date): ISODate {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Geser tanggal sebanyak hari kalender (boleh negatif). */
export function addDays(value: ISODate, days: number): ISODate {
  if (!Number.isInteger(days)) {
    throw new RangeError("Jumlah hari harus bilangan bulat");
  }
  const date = parseISODate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return formatISODate(date);
}

/** Hari dalam pekan: 0 = Minggu, 1 = Senin, ... 6 = Sabtu. */
export function dayOfWeek(value: ISODate): number {
  return parseISODate(value).getUTCDay();
}

/** Perbandingan kronologis dua tanggal ISO. */
export function compareISODate(a: ISODate, b: ISODate): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function minISODate(a: ISODate, b: ISODate): ISODate {
  return compareISODate(a, b) <= 0 ? a : b;
}

export function maxISODate(a: ISODate, b: ISODate): ISODate {
  return compareISODate(a, b) >= 0 ? a : b;
}

/** Semua tanggal kalender dari `start` sampai `end` (inklusif). */
export function eachDate(start: ISODate, end: ISODate): ISODate[] {
  const dates: ISODate[] = [];
  for (
    let current = start;
    compareISODate(current, end) <= 0;
    current = addDays(current, 1)
  ) {
    dates.push(current);
  }
  return dates;
}
