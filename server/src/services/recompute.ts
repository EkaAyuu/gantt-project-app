import {
  createCalendar,
  dependencyTypeSchema,
  parseWeekendDays,
  prioritySchema,
  ScheduleError,
  scheduleProject,
  type ScheduleDependencyInput,
  type ScheduleTaskInput,
  type Task as TaskDto,
} from "@gantt/shared";
import { prisma } from "../db.js";
import { ApiError } from "../middleware/error.js";
import { listProjectTasks } from "./snapshot.js";

/** Bentuk minimal tugas yang dibutuhkan mesin penjadwalan. */
export interface SchedulableTask {
  id: string;
  parentId: string | null;
  position: number;
  name: string;
  description: string | null;
  startDate: string;
  durationDays: number;
  priority: string;
  color: string;
  progress: number;
  optimisticDays: number | null;
  pessimisticDays: number | null;
}

export function toScheduleInput(task: SchedulableTask): ScheduleTaskInput {
  return {
    id: task.id,
    parentId: task.parentId,
    position: task.position,
    name: task.name,
    description: task.description,
    startDate: task.startDate,
    durationDays: task.durationDays,
    priority: prioritySchema.parse(task.priority),
    color: task.color,
    progress: task.progress,
    optimisticDays: task.optimisticDays,
    pessimisticDays: task.pessimisticDays,
  };
}

/**
 * Hitung ulang jadwal seluruh tugas proyek memakai mesin `shared`,
 * simpan hasilnya secara atomik, lalu kembalikan seluruh tugas terbaru.
 */
export async function recomputeProject(projectId: string): Promise<TaskDto[]> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { holidays: true },
  });
  if (!project) {
    throw new ApiError(404, "NOT_FOUND", "Proyek tidak ditemukan");
  }

  const [tasks, dependencies] = await Promise.all([
    prisma.task.findMany({ where: { projectId } }),
    prisma.dependency.findMany({ where: { predecessor: { projectId } } }),
  ]);

  const calendar = createCalendar({
    weekendDays: parseWeekendDays(project.weekendDays),
    holidays: project.holidays.map((holiday) => holiday.date),
  });

  const dependencyInputs: ScheduleDependencyInput[] = dependencies.map(
    (dependency) => ({
      predecessorId: dependency.predecessorId,
      successorId: dependency.successorId,
      type: dependencyTypeSchema.parse(dependency.type),
      lagDays: dependency.lagDays,
    }),
  );

  let scheduled;
  try {
    scheduled = scheduleProject({
      tasks: tasks.map(toScheduleInput),
      dependencies: dependencyInputs,
      calendar,
    });
  } catch (error) {
    if (error instanceof ScheduleError) {
      throw new ApiError(422, error.code, error.message);
    }
    throw error;
  }

  await prisma.$transaction(
    scheduled.map((task) =>
      prisma.task.update({
        where: { id: task.id },
        data: {
          scheduledStart: task.scheduledStart,
          scheduledEnd: task.scheduledEnd,
          durationDays: task.durationDays,
          progress: task.progress,
        },
      }),
    ),
  );

  return listProjectTasks(projectId);
}
