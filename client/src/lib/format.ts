import { PRIORITY_LABELS, formatRupiah, type Priority } from "@gantt/shared";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const MONTHS_LONG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const WEEKDAYS_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export function formatDate(value: string): string {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${Number(day)} ${MONTHS_SHORT[Number(month) - 1] ?? month} ${year}`;
}

export function formatDateLong(value: string): string {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${Number(day)} ${MONTHS_LONG[Number(month) - 1] ?? month} ${year}`;
}

export function formatMonthYear(monthIndex: number, year: number): string {
  return `${MONTHS_LONG[monthIndex] ?? ""} ${year}`;
}

export function weekdayShort(dayIndex: number): string {
  return WEEKDAYS_SHORT[dayIndex] ?? "";
}

export const WEEKDAY_LABELS = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;

export function priorityLabel(priority: Priority): string {
  return PRIORITY_LABELS[priority] ?? priority;
}

export function money(amount: number): string {
  return formatRupiah(amount);
}

export function percent(value: number): string {
  return `${Math.round(value)}%`;
}
