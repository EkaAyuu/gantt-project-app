import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { CalendarOff, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import {
  dayOfWeek,
  formatISODate,
  holidayCreateSchema,
  parseWeekendDays,
  type Holiday,
  type ProjectSnapshot,
} from "@gantt/shared";
import { api } from "../lib/api";
import { errorMessage, useInvalidateProject } from "../hooks/queries";
import { formatDate } from "../lib/format";
import { ProjectLayout } from "../components/layout/ProjectLayout";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Field, TextInput } from "../components/ui/fields";
import { Card, EmptyState } from "../components/ui/surface";
import { ConfirmDialog } from "../components/ui/modal";
import { useToast } from "../components/ui/toast";

const DAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;

const MONTH_NAMES = [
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
] as const;

export function CalendarPage() {
  const { id } = useParams<{ id: string }>();
  const projectId = id ?? "";

  return (
    <ProjectLayout projectId={projectId} active="calendar">
      {(snapshot) => <CalendarContent projectId={projectId} snapshot={snapshot} />}
    </ProjectLayout>
  );
}

function CalendarContent({
  projectId,
  snapshot,
}: {
  projectId: string;
  snapshot: ProjectSnapshot;
}) {
  const invalidate = useInvalidateProject(projectId);
  const { pushToast } = useToast();

  const weekendDays = useMemo(
    () => parseWeekendDays(snapshot.project.weekendDays),
    [snapshot.project.weekendDays],
  );
  const holidayByDate = useMemo(
    () => new Map(snapshot.holidays.map((holiday) => [holiday.date, holiday])),
    [snapshot.holidays],
  );

  const [saveError, setSaveError] = useState<string | undefined>();
  const [holidayToDelete, setHolidayToDelete] = useState<Holiday | null>(null);

  const weekendMutation = useMutation({
    mutationFn: (days: number[]) =>
      api.calendar.updateWeekend(projectId, { weekendDays: days }),
    onSuccess: () => {
      setSaveError(undefined);
      invalidate();
      pushToast("Jadwal diperbarui");
    },
    onError: (error) => setSaveError(errorMessage(error, "Gagal mengubah akhir pekan")),
  });

  const toggleWeekend = (day: number) => {
    const next = weekendDays.includes(day)
      ? weekendDays.filter((item) => item !== day)
      : [...weekendDays, day].sort((a, b) => a - b);
    setSaveError(undefined);
    weekendMutation.mutate(next);
  };

  const addHolidayMutation = useMutation({
    mutationFn: (values: { date: string; name: string }) =>
      api.calendar.addHoliday(projectId, values),
    onSuccess: () => {
      invalidate();
      pushToast("Hari libur ditambahkan, jadwal diperbarui");
      resetHolidayForm();
    },
    onError: (error) => setHolidayFormError(errorMessage(error, "Gagal menambah hari libur")),
  });

  const deleteHolidayMutation = useMutation({
    mutationFn: (holidayId: string) => api.calendar.removeHoliday(holidayId),
    onSuccess: () => {
      invalidate();
      pushToast("Hari libur dihapus");
      setHolidayToDelete(null);
    },
    onError: (error) => {
      pushToast(errorMessage(error, "Gagal menghapus hari libur"), "error");
      setHolidayToDelete(null);
    },
  });

  const [holidayFormError, setHolidayFormError] = useState<string | undefined>();

  const {
    register,
    handleSubmit,
    reset: resetHolidayForm,
    formState: { errors },
  } = useForm<{ date: string; name: string }>({
    resolver: zodResolver(holidayCreateSchema),
    defaultValues: { date: "", name: "" },
  });

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start">
      <div className="flex flex-col gap-4">
        <Card className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">Akhir pekan</h2>
              <p className="mt-0.5 text-sm text-ink-2">
                Hari yang dicentang tidak dihitung sebagai hari kerja. Perubahan langsung
                menggeser seluruh jadwal.
              </p>
            </div>
            {weekendMutation.isPending ? (
              <Badge tone="brand">Menyimpan…</Badge>
            ) : null}
          </div>

          <fieldset className="mt-3">
            <legend className="sr-only">Pilih hari akhir pekan</legend>
            <div className="flex flex-wrap gap-2">
              {DAY_NAMES.map((name, day) => {
                const checked = weekendDays.includes(day);
                return (
                  <label
                    key={day}
                    className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors ${
                      checked
                        ? "border-brand-600 bg-brand-50 text-brand-800"
                        : "border-border-strong bg-surface text-ink-2 hover:bg-surface-2"
                    } ${weekendMutation.isPending ? "opacity-60" : ""}`}
                  >
                    <input
                      type="checkbox"
                      className="size-4 accent-brand-700"
                      checked={checked}
                      disabled={weekendMutation.isPending}
                      onChange={() => toggleWeekend(day)}
                    />
                    {name}
                  </label>
                );
              })}
            </div>
          </fieldset>

          {saveError ? (
            <p role="alert" className="mt-3 text-sm text-danger">
              {saveError}
            </p>
          ) : null}
          <p className="mt-3 text-xs text-ink-3">
            Minimal satu hari dalam sepekan harus tetap menjadi hari kerja.
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <h2 className="text-base font-semibold text-ink">Hari libur</h2>
          <p className="mt-0.5 text-sm text-ink-2">
            Libur khusus proyek ini, di luar akhir pekan mingguan.
          </p>

          {snapshot.holidays.length === 0 ? (
            <div className="mt-3">
              <EmptyState
                title="Belum ada hari libur"
                description="Tambahkan tanggal libur agar durasi tugas tidak menghitungnya."
              />
            </div>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-border">
              {snapshot.holidays.map((holiday) => (
                <li key={holiday.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning-bg text-warning">
                    <CalendarOff aria-hidden className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{holiday.name}</p>
                    <p className="text-xs text-ink-3">{formatDate(holiday.date)}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Hapus hari libur ${holiday.name}`}
                    onClick={() => setHolidayToDelete(holiday)}
                    className="rounded-md p-2 text-ink-3 hover:bg-danger-bg hover:text-danger"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form
            className="mt-4 grid gap-3 rounded-md border border-border bg-surface-2/60 p-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] sm:items-end"
            onSubmit={handleSubmit((values) => {
              setHolidayFormError(undefined);
              addHolidayMutation.mutate(values);
            })}
            noValidate
          >
            <Field id="holiday-date" label="Tanggal" required error={errors.date?.message}>
              <TextInput id="holiday-date" type="date" {...register("date")} />
            </Field>
            <Field id="holiday-name" label="Nama libur" required error={errors.name?.message}>
              <TextInput
                id="holiday-name"
                placeholder="Contoh: Hari Raya Natal"
                {...register("name")}
              />
            </Field>
            <Button type="submit" loading={addHolidayMutation.isPending} className="sm:mb-0">
              <Plus aria-hidden className="size-4" />
              Tambah
            </Button>
            {holidayFormError ? (
              <p role="alert" className="text-sm text-danger sm:col-span-3">
                {holidayFormError}
              </p>
            ) : null}
          </form>
        </Card>

        <ConfirmDialog
          open={holidayToDelete !== null}
          title="Hapus hari libur?"
          message={`"${holidayToDelete?.name ?? ""}" pada ${formatDate(
            holidayToDelete?.date ?? "",
          )} akan dihapus dan jadwal dihitung ulang.`}
          loading={deleteHolidayMutation.isPending}
          onCancel={() => setHolidayToDelete(null)}
          onConfirm={() => {
            if (holidayToDelete) deleteHolidayMutation.mutate(holidayToDelete.id);
          }}
        />
      </div>

      <MiniCalendar
        startDate={snapshot.project.startDate}
        weekendDays={weekendDays}
        holidays={holidayByDate}
      />
    </div>
  );
}

function MiniCalendar({
  startDate,
  weekendDays,
  holidays,
}: {
  startDate: string;
  weekendDays: number[];
  holidays: Map<string, Holiday>;
}) {
  const [monthCursor, setMonthCursor] = useState(() => startDate.slice(0, 7));

  const { cells, firstWeekday, daysInMonth, monthLabel } = useMemo(() => {
    const year = Number(monthCursor.slice(0, 4));
    const month = Number(monthCursor.slice(5, 7));
    const first = `${monthCursor}-01`;
    const total = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const weekday = dayOfWeek(first);
    const list: string[] = [];
    for (let day = 1; day <= total; day += 1) {
      list.push(`${monthCursor}-${String(day).padStart(2, "0")}`);
    }
    return {
      cells: list,
      firstWeekday: weekday,
      daysInMonth: total,
      monthLabel: `${MONTH_NAMES[month - 1]} ${year}`,
    };
  }, [monthCursor]);

  const shiftMonth = (delta: number) => {
    const year = Number(monthCursor.slice(0, 4));
    const month = Number(monthCursor.slice(5, 7));
    const date = new Date(Date.UTC(year, month - 1 + delta, 1));
    setMonthCursor(formatISODate(date).slice(0, 7));
  };

  const today = formatISODate(new Date());

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-ink">Kalender bulanan</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => shiftMonth(-1)}
            className="rounded-md p-2 text-ink-2 hover:bg-surface-2 hover:text-ink"
          >
            <ChevronLeft aria-hidden className="size-4" />
          </button>
          <span aria-live="polite" className="min-w-32 text-center text-sm font-medium text-ink">
            {monthLabel}
          </span>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() => shiftMonth(1)}
            className="rounded-md p-2 text-ink-2 hover:bg-surface-2 hover:text-ink"
          >
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-ink-3">
        {DAY_NAMES.map((name) => (
          <div key={name} className="py-1 font-medium">
            {name.slice(0, 3)}
          </div>
        ))}

        {Array.from({ length: firstWeekday }, (_, index) => (
          <div key={`blank-${index}`} aria-hidden />
        ))}

        {cells.map((date) => {
          const holiday = holidays.get(date);
          const trimmed = date.slice(8, 10).replace(/^0/, "");
          const isWeekend = weekendDays.includes(dayOfWeek(date));
          const isNonWorking = isWeekend || Boolean(holiday);
          const isToday = date === today;

          return (
            <div
              key={date}
              aria-label={`${formatDate(date)}${
                holiday ? `, libur ${holiday.name}` : isWeekend ? ", akhir pekan" : ""
              }`}
              className={`relative flex aspect-square items-center justify-center rounded-md text-sm ${
                isNonWorking
                  ? "bg-surface-2 text-ink-3 line-through decoration-ink-3/50"
                  : "text-ink"
              } ${isToday ? "ring-2 ring-brand-600 ring-offset-1" : ""}`}
            >
              {trimmed}
              {holiday ? (
                <span
                  aria-hidden
                  className="absolute bottom-1 size-1.5 rounded-full bg-danger"
                />
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-3 border-t border-border pt-3 text-xs text-ink-2">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-sm bg-surface-2 ring-1 ring-border" />
          Hari non-kerja
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-1.5 rounded-full bg-danger" />
          Hari libur
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-sm ring-2 ring-brand-600" />
          Hari ini
        </span>
      </div>

      <p className="mt-3 text-xs text-ink-3">
        {daysInMonth} hari pada bulan ini. Jadwal proyek dimulai{" "}
        {formatDate(startDate)}.
      </p>
    </Card>
  );
}
