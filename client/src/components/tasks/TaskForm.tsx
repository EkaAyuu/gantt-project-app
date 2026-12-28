import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  PRIORITIES,
  hexColorSchema,
  isValidISODate,
  prioritySchema,
  type Priority,
  type Task,
} from "@gantt/shared";
import { Field, Select, Textarea, TextInput } from "../ui/fields";
import { Button } from "../ui/button";
import { priorityLabel } from "../../lib/format";

const COLOR_PRESETS = [
  "#0F766E",
  "#2563EB",
  "#7C3AED",
  "#D97706",
  "#059669",
  "#DC2626",
  "#475569",
];

export const taskFormSchema = z.object({
  name: z.string().trim().min(1, "Nama tugas wajib diisi").max(200),
  description: z.string().max(2000),
  parentId: z.string(),
  durationDays: z
    .number({ error: "Durasi wajib diisi" })
    .int("Durasi harus bilangan bulat")
    .min(1, "Durasi minimal 1 hari")
    .max(3650, "Durasi maksimal 3650 hari"),
  startDate: z
    .string()
    .refine((value) => isValidISODate(value), "Tanggal mulai tidak valid"),
  priority: prioritySchema,
  color: hexColorSchema,
  progress: z
    .number({ error: "Progres wajib diisi" })
    .int("Progres harus bilangan bulat")
    .min(0, "Progres minimal 0")
    .max(100, "Progres maksimal 100"),
  optimisticDays: z.number().int("Harus bilangan bulat").min(1, "Minimal 1 hari").max(3650).nullable(),
  pessimisticDays: z.number().int("Harus bilangan bulat").min(1, "Minimal 1 hari").max(3650).nullable(),
});

export type TaskFormValues = z.infer<typeof taskFormSchema>;

export function taskToFormValues(task: Task, fallbackStart: string): TaskFormValues {
  return {
    name: task.name,
    description: task.description ?? "",
    parentId: task.parentId ?? "",
    durationDays: task.durationDays,
    startDate: task.startDate || fallbackStart,
    priority: task.priority,
    color: task.color,
    progress: task.progress,
    optimisticDays: task.optimisticDays,
    pessimisticDays: task.pessimisticDays,
  };
}

export const NEW_TASK_DEFAULTS: TaskFormValues = {
  name: "",
  description: "",
  parentId: "",
  durationDays: 1,
  startDate: "",
  priority: "MEDIUM",
  color: COLOR_PRESETS[0] ?? "#0F766E",
  progress: 0,
  optimisticDays: null,
  pessimisticDays: null,
};

const numericRegister = {
  valueAsNumber: true,
  setValueAs: (value: string) =>
    value === "" || value === null || value === undefined ? null : Number(value),
};

export function TaskForm({
  id,
  defaultValues,
  parentOptions,
  isParentTask,
  submitting,
  serverError,
  onSubmit,
  onCancel,
  formStartDate,
}: {
  id: string;
  defaultValues: TaskFormValues;
  parentOptions: Array<{ id: string; name: string }>;
  isParentTask: boolean;
  submitting: boolean;
  serverError?: string;
  onSubmit: (values: TaskFormValues) => void;
  onCancel: () => void;
  formStartDate: string;
}) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: { ...defaultValues, startDate: defaultValues.startDate || formStartDate },
  });

  const color = watch("color");
  const progress = watch("progress");
  const computedDisabled = isParentTask;

  return (
    <form
      id={id}
      className="flex flex-col gap-5"
      onSubmit={handleSubmit(onSubmit)}
      noValidate
    >
      {serverError ? (
        <div
          role="alert"
          className="rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-sm text-danger"
        >
          {serverError}
        </div>
      ) : null}

      {isParentTask ? (
        <p className="rounded-md border border-info/25 bg-info-bg px-3 py-2 text-xs text-info">
          Ini tugas induk. Durasi, tanggal, progres, dan estimasi dihitung otomatis
          dari sub-tugas.
        </p>
      ) : null}

      <Field id="task-name" label="Nama tugas" required error={errors.name?.message}>
        <TextInput
          id="task-name"
          placeholder="Contoh: Rancang database dan API"
          aria-invalid={Boolean(errors.name)}
          {...register("name")}
        />
      </Field>

      <Field id="task-description" label="Deskripsi" error={errors.description?.message}>
        <Textarea
          id="task-description"
          placeholder="Keterangan singkat (opsional)"
          {...register("description")}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="task-parent" label="Tugas induk" hint="Kosongkan untuk tugas utama.">
          <Select id="task-parent" {...register("parentId")}>
            <option value="">Tanpa induk</option>
            {parentOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          id="task-start"
          label="Mulai paling awal"
          required
          error={errors.startDate?.message}
        >
          <TextInput
            id="task-start"
            type="date"
            disabled={computedDisabled}
            aria-invalid={Boolean(errors.startDate)}
            {...register("startDate")}
          />
        </Field>

        <Field id="task-duration" label="Durasi (hari kerja)" required error={errors.durationDays?.message}>
          <TextInput
            id="task-duration"
            type="number"
            min={1}
            step={1}
            disabled={computedDisabled}
            aria-invalid={Boolean(errors.durationDays)}
            {...register("durationDays", numericRegister)}
          />
        </Field>

        <Field id="task-priority" label="Prioritas" required error={errors.priority?.message}>
          <Select id="task-priority" {...register("priority")}>
            {PRIORITIES.map((priority: Priority) => (
              <option key={priority} value={priority}>
                {priorityLabel(priority)}
              </option>
            ))}
          </Select>
        </Field>

        <Field id="task-progress" label="Progres" error={errors.progress?.message}>
          <div className="flex items-center gap-3">
            <input
              id="task-progress"
              type="range"
              min={0}
              max={100}
              step={1}
              disabled={computedDisabled}
              className="h-2 flex-1 cursor-pointer accent-brand-700"
              aria-describedby="task-progress-value"
              {...register("progress", numericRegister)}
            />
            <span
              id="task-progress-value"
              className="w-10 text-right text-sm font-medium tabular-nums text-ink-2"
            >
              {Number.isFinite(progress) ? progress : 0}%
            </span>
          </div>
        </Field>

        <Field id="task-color" label="Warna indikator" error={errors.color?.message}>
          <div className="flex flex-wrap items-center gap-2">
            {COLOR_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-label={`Pilih warna ${preset}`}
                aria-pressed={color.toLowerCase() === preset.toLowerCase()}
                onClick={() => setValue("color", preset, { shouldValidate: true })}
                className={`size-7 rounded-full border-2 transition-transform hover:scale-110 ${
                  color.toLowerCase() === preset.toLowerCase()
                    ? "border-ink"
                    : "border-transparent"
                }`}
                style={{ backgroundColor: preset }}
              />
            ))}
            <input
              type="color"
              aria-label="Warna kustom"
              className="h-7 w-9 cursor-pointer rounded border border-border bg-surface p-0.5"
              {...register("color")}
            />
          </div>
        </Field>
      </div>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium text-ink">
          Estimasi PERT <span className="font-normal text-ink-3">(opsional)</span>
        </legend>
        <Field id="task-optimistic" label="Optimistis (hari)" error={errors.optimisticDays?.message}>
          <TextInput
            id="task-optimistic"
            type="number"
            min={1}
            step={1}
            disabled={computedDisabled}
            {...register("optimisticDays", numericRegister)}
          />
        </Field>
        <Field id="task-pessimistic" label="Pesimistis (hari)" error={errors.pessimisticDays?.message}>
          <TextInput
            id="task-pessimistic"
            type="number"
            min={1}
            step={1}
            disabled={computedDisabled}
            {...register("pessimisticDays", numericRegister)}
          />
        </Field>
      </fieldset>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
          Batal
        </Button>
        <Button type="submit" loading={submitting}>
          Simpan tugas
        </Button>
      </div>
    </form>
  );
}
