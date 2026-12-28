import { addDays, compareISODate, dayOfWeek } from "./dates.js";
import type { ISODate } from "./types.js";

export const DEFAULT_WEEKEND_DAYS: readonly number[] = [0, 6];

/** Batas pencarian hari kerja agar tidak terjadi loop tanpa akhir. */
const MAX_SEARCH_DAYS = 3660;

export interface ProjectCalendar {
  /** Hari non-kerja mingguan: 0 = Minggu ... 6 = Sabtu. */
  weekendDays: ReadonlySet<number>;
  /** Tanggal libur khusus proyek. */
  holidays: ReadonlySet<ISODate>;
}

export interface CalendarConfig {
  weekendDays?: readonly number[];
  holidays?: readonly ISODate[];
}

/** Lempar `RangeError` bila daftar akhir pekan tidak masuk akal. */
export function validateWeekendDays(days: readonly number[]): void {
  for (const day of days) {
    if (!Number.isInteger(day) || day < 0 || day > 6) {
      throw new RangeError(`Hari akhir pekan tidak valid: ${day}`);
    }
  }
  if (new Set(days).size >= 7) {
    throw new RangeError("Akhir pekan tidak boleh berisi ketujuh hari");
  }
}

export function createCalendar(config: CalendarConfig = {}): ProjectCalendar {
  const weekendDays = config.weekendDays ?? DEFAULT_WEEKEND_DAYS;
  validateWeekendDays(weekendDays);
  return {
    weekendDays: new Set(weekendDays),
    holidays: new Set(config.holidays ?? []),
  };
}

/** Baca kolom string `weekendDays` (mis. `"0,6"`) menjadi daftar angka. */
export function parseWeekendDays(value: string): number[] {
  const days = value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .map((part) => Number(part));
  validateWeekendDays(days);
  return [...new Set(days)].sort((a, b) => a - b);
}

/** Tulis daftar hari akhir pekan menjadi kolom string `"0,6"`. */
export function formatWeekendDays(days: readonly number[]): string {
  validateWeekendDays(days);
  return [...new Set(days)].sort((a, b) => a - b).join(",");
}

export function isWorkingDay(calendar: ProjectCalendar, date: ISODate): boolean {
  return !calendar.weekendDays.has(dayOfWeek(date)) && !calendar.holidays.has(date);
}

/** `date` itu sendiri bila hari kerja, selain itu hari kerja berikutnya. */
export function nextWorkingDay(calendar: ProjectCalendar, date: ISODate): ISODate {
  let current = date;
  for (let step = 0; step <= MAX_SEARCH_DAYS; step += 1) {
    if (isWorkingDay(calendar, current)) return current;
    current = addDays(current, 1);
  }
  throw new RangeError(`Tidak ada hari kerja dalam ${MAX_SEARCH_DAYS} hari sejak ${date}`);
}

/**
 * Geser `date` sebanyak `amount` hari kerja (boleh negatif).
 * `date` sendiri harus hari kerja.
 */
export function shiftWorkingDays(
  calendar: ProjectCalendar,
  date: ISODate,
  amount: number,
): ISODate {
  if (!Number.isInteger(amount)) {
    throw new RangeError("Jumlah hari kerja harus bilangan bulat");
  }
  if (!isWorkingDay(calendar, date)) {
    throw new RangeError(`Tanggal ${date} bukan hari kerja`);
  }

  const step = amount >= 0 ? 1 : -1;
  let remaining = Math.abs(amount);
  let current = date;
  let searched = 0;

  while (remaining > 0) {
    current = addDays(current, step);
    searched += 1;
    if (searched > MAX_SEARCH_DAYS * Math.max(1, Math.abs(amount))) {
      throw new RangeError(`Tidak dapat menggeser ${amount} hari kerja dari ${date}`);
    }
    if (isWorkingDay(calendar, current)) remaining -= 1;
  }

  return current;
}

/** Jumlah hari kerja dari `start` sampai `end` (inklusif). 0 bila `start` setelah `end`. */
export function workingDaysBetween(
  calendar: ProjectCalendar,
  start: ISODate,
  end: ISODate,
): number {
  let count = 0;
  for (
    let current = start;
    compareISODate(current, end) <= 0;
    current = addDays(current, 1)
  ) {
    if (isWorkingDay(calendar, current)) count += 1;
  }
  return count;
}

/** Semua hari kerja dari `start` sampai `end` (inklusif). */
export function eachWorkingDay(
  calendar: ProjectCalendar,
  start: ISODate,
  end: ISODate,
): ISODate[] {
  const days: ISODate[] = [];
  for (
    let current = start;
    compareISODate(current, end) <= 0;
    current = addDays(current, 1)
  ) {
    if (isWorkingDay(calendar, current)) days.push(current);
  }
  return days;
}
