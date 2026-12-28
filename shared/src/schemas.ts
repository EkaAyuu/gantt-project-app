import { z } from "zod";
import { validateWeekendDays } from "./calendar.js";
import { isValidISODate } from "./dates.js";
import { DEPENDENCY_TYPES, PRIORITIES } from "./types.js";

/** Tanggal ISO `YYYY-MM-DD` yang benar-benar ada. */
export const isoDateSchema = z
  .string()
  .refine(isValidISODate, { message: "Tanggal harus berformat YYYY-MM-DD dan valid" });

export const prioritySchema = z.enum(PRIORITIES);
export const dependencyTypeSchema = z.enum(DEPENDENCY_TYPES);

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Warna harus berformat hex #RRGGBB");

// Normalisasi dulu (trim + huruf kecil) baru divalidasi sebagai email.
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Format email tidak valid"));

export const weekendDaysSchema = z
  .array(
    z.number().int().min(0).max(6),
    "Hari harus berupa angka 0 (Minggu) sampai 6 (Sabtu)",
  )
  .superRefine((days, ctx) => {
    try {
      validateWeekendDays(days);
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        message:
          error instanceof Error ? error.message : "Daftar akhir pekan tidak valid",
      });
    }
  });

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(100),
  email: emailSchema,
  password: z.string().min(8, "Password minimal 8 karakter").max(200),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password wajib diisi").max(200),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const projectCreateSchema = z.object({
  name: z.string().trim().min(1, "Nama proyek wajib diisi").max(150),
  description: z.string().trim().max(2000).nullable().optional(),
  startDate: isoDateSchema,
  weekendDays: weekendDaysSchema.optional(),
});
export type ProjectCreateInput = z.infer<typeof projectCreateSchema>;

export const projectUpdateSchema = projectCreateSchema
  .pick({ name: true, description: true, startDate: true })
  .partial();
export type ProjectUpdateInput = z.infer<typeof projectUpdateSchema>;

export const taskCreateSchema = z.object({
  name: z.string().trim().min(1, "Nama tugas wajib diisi").max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  parentId: z.string().min(1).nullable().optional(),
  durationDays: z.number().int().min(1, "Durasi minimal 1 hari").max(3650),
  startDate: isoDateSchema,
  priority: prioritySchema.default("MEDIUM"),
  color: hexColorSchema.default("#0F766E"),
  progress: z.number().int().min(0).max(100).default(0),
  optimisticDays: z.number().int().min(1).max(3650).nullable().optional(),
  pessimisticDays: z.number().int().min(1).max(3650).nullable().optional(),
  position: z.number().int().min(0).optional(),
});
export type TaskCreateInput = z.infer<typeof taskCreateSchema>;

// Ditulis ulang tanpa nilai default: `partial()` pada skema create akan tetap
// menerapkan default (progress 0, color) sehingga field yang tidak dikirim
// dianggap berubah.
export const taskUpdateSchema = z.object({
  name: z.string().trim().min(1, "Nama tugas wajib diisi").max(200).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  durationDays: z.number().int().min(1, "Durasi minimal 1 hari").max(3650).optional(),
  startDate: isoDateSchema.optional(),
  priority: prioritySchema.optional(),
  color: hexColorSchema.optional(),
  progress: z.number().int().min(0).max(100).optional(),
  optimisticDays: z.number().int().min(1).max(3650).nullable().optional(),
  pessimisticDays: z.number().int().min(1).max(3650).nullable().optional(),
});
export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;

export const dependencyCreateSchema = z.object({
  predecessorId: z.string().min(1, "Predecessor wajib diisi"),
  type: dependencyTypeSchema.default("FS"),
  lagDays: z
    .number()
    .int()
    .min(-365, "Lag minimal -365 hari")
    .max(365, "Lag maksimal 365 hari")
    .default(0),
});
export type DependencyCreateInput = z.infer<typeof dependencyCreateSchema>;

export const dependencyUpdateSchema = z.object({
  type: dependencyTypeSchema.optional(),
  lagDays: z.number().int().min(-365).max(365).optional(),
});
export type DependencyUpdateInput = z.infer<typeof dependencyUpdateSchema>;

export const resourceCreateSchema = z.object({
  name: z.string().trim().min(1, "Nama anggota wajib diisi").max(100),
  email: emailSchema,
  role: z.string().trim().min(1, "Peran wajib diisi").max(100),
  salary: z
    .number()
    .int()
    .min(0, "Gaji tidak boleh negatif")
    .max(1_000_000_000),
});
export type ResourceCreateInput = z.infer<typeof resourceCreateSchema>;

export const resourceUpdateSchema = resourceCreateSchema.partial();
export type ResourceUpdateInput = z.infer<typeof resourceUpdateSchema>;

export const assignmentCreateSchema = z.object({
  resourceId: z.string().min(1, "Resource wajib diisi"),
  allocationPercent: z.number().int().min(1).max(100).default(100),
});
export type AssignmentCreateInput = z.infer<typeof assignmentCreateSchema>;

export const assignmentUpdateSchema = z.object({
  allocationPercent: z.number().int().min(1).max(100),
});
export type AssignmentUpdateInput = z.infer<typeof assignmentUpdateSchema>;

export const calendarUpdateSchema = z.object({
  weekendDays: weekendDaysSchema,
});
export type CalendarUpdateInput = z.infer<typeof calendarUpdateSchema>;

export const holidayCreateSchema = z.object({
  date: isoDateSchema,
  name: z.string().trim().min(1, "Nama libur wajib diisi").max(100),
});
export type HolidayCreateInput = z.infer<typeof holidayCreateSchema>;

export const taskMoveSchema = z.object({
  parentId: z.string().min(1).nullable().optional(),
  position: z.number().int().min(0).optional(),
});
export type TaskMoveInput = z.infer<typeof taskMoveSchema>;
