import {
  addDays,
  compareISODate,
  createCalendar,
  nextWorkingDay,
  parseWeekendDays,
  ScheduleError,
  scheduleProject,
  workingDaysBetween,
  type Dependency,
  type Holiday,
  type ProjectCalendar,
  type ScheduledTask,
  type Task,
} from "@gantt/shared";

export const ROW_HEIGHT = 44;
export const HEADER_HEIGHT = 56;

export type Zoom = "day" | "week" | "month";

export const ZOOM_WIDTH: Record<Zoom, number> = { day: 30, week: 12, month: 5 };

export function calculateDayWidth(zoom: Zoom): number {
  return ZOOM_WIDTH[zoom];
}
export const ZOOM_LABEL: Record<Zoom, string> = {
  day: "Hari",
  week: "Minggu",
  month: "Bulan",
};

export interface GanttRow {
  task: Task;
  depth: number;
  wbs: string;
  hasChildren: boolean;
}

export function buildGanttRows(
  tasks: readonly Task[],
  collapsed: ReadonlySet<string>,
): GanttRow[] {
  const byParent = new Map<string | null, Task[]>();
  for (const task of tasks) {
    const siblings = byParent.get(task.parentId) ?? [];
    siblings.push(task);
    byParent.set(task.parentId, siblings);
  }
  for (const siblings of byParent.values()) {
    siblings.sort(
      (a, b) =>
        a.position - b.position ||
        a.name.localeCompare(b.name) ||
        a.id.localeCompare(b.id),
    );
  }

  const rows: GanttRow[] = [];
  const walk = (parentId: string | null, depth: number, prefix: string): void => {
    const children = byParent.get(parentId) ?? [];
    children.forEach((task, index) => {
      const wbs = prefix ? `${prefix}.${index + 1}` : String(index + 1);
      const hasChildren = (byParent.get(task.id) ?? []).length > 0;
      rows.push({ task, depth, wbs, hasChildren });
      if (hasChildren && !collapsed.has(task.id)) {
        walk(task.id, depth + 1, wbs);
      }
    });
  };
  walk(null, 0, "");
  return rows;
}

export function toProjectCalendar(
  weekendDays: string,
  holidays: readonly Holiday[],
): ProjectCalendar {
  return createCalendar({
    weekendDays: parseWeekendDays(weekendDays),
    holidays: holidays.map((holiday) => holiday.date),
  });
}

export function diffDays(from: string, to: string): number {
  const fromTime = Date.parse(`${from}T00:00:00Z`);
  const toTime = Date.parse(`${to}T00:00:00Z`);
  return Math.round((toTime - fromTime) / 86_400_000);
}

export interface TimelineBounds {
  start: string;
  end: string;
  totalDays: number;
}

export function computeTimelineBounds(
  tasks: readonly Task[],
  fallbackStart: string,
): TimelineBounds {
  if (tasks.length === 0) {
    return { start: fallbackStart, end: fallbackStart, totalDays: 1 };
  }

  let min = tasks[0]?.scheduledStart ?? fallbackStart;
  let max = tasks[0]?.scheduledEnd ?? fallbackStart;
  for (const task of tasks) {
    if (compareISODate(task.scheduledStart, min) < 0) min = task.scheduledStart;
    if (compareISODate(task.scheduledEnd, max) > 0) max = task.scheduledEnd;
  }

  const start = addDays(min, -2);
  const end = addDays(max, 4);
  return { start, end, totalDays: diffDays(start, end) + 1 };
}

export function barLeft(date: string, boundsStart: string, dayWidth: number): number {
  return Math.max(0, diffDays(boundsStart, date) * dayWidth);
}

export function barWidth(start: string, end: string, dayWidth: number): number {
  return Math.max(dayWidth, (diffDays(start, end) + 1) * dayWidth);
}

export function localTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface ScheduleOverride {
  taskId: string;
  startDate?: string;
  durationDays?: number;
}

export type PreviewSchedules = Map<
  string,
  { scheduledStart: string; scheduledEnd: string }
>;

/**
 * Pratinjau jadwal memakai mesin `shared` saat drag, tanpa menyimpan apa pun.
 * `null` bila pratinjau gagal (mis. hierarki tidak valid).
 */
export function buildPreview(
  tasks: readonly Task[],
  dependencies: readonly Dependency[],
  calendar: ProjectCalendar,
  override: ScheduleOverride,
): PreviewSchedules | null {
  const parentIds = new Set(
    tasks
      .map((task) => task.parentId)
      .filter((parentId): parentId is string => parentId !== null),
  );
  const byId = new Map(tasks.map((task) => [task.id, task]));

  const depthOf = (taskId: string): number => {
    let depth = 0;
    let parentId = byId.get(taskId)?.parentId ?? null;
    const seen = new Set<string>();
    while (parentId !== null && !seen.has(parentId)) {
      seen.add(parentId);
      depth += 1;
      parentId = byId.get(parentId)?.parentId ?? null;
    }
    return depth;
  };

  const inputs: ScheduledTask[] = tasks.map((task) => ({
    id: task.id,
    parentId: task.parentId,
    position: task.position,
    name: task.name,
    description: task.description,
    startDate:
      task.id === override.taskId && override.startDate
        ? override.startDate
        : task.startDate,
    durationDays:
      task.id === override.taskId && override.durationDays !== undefined
        ? override.durationDays
        : task.durationDays,
    priority: task.priority,
    color: task.color,
    progress: task.progress,
    optimisticDays: task.optimisticDays,
    pessimisticDays: task.pessimisticDays,
    scheduledStart: task.scheduledStart,
    scheduledEnd: task.scheduledEnd,
    isParent: parentIds.has(task.id),
    depth: depthOf(task.id),
  }));

  try {
    const scheduled = scheduleProject({
      tasks: inputs,
      dependencies: dependencies.map((dependency) => ({
        predecessorId: dependency.predecessorId,
        successorId: dependency.successorId,
        type: dependency.type,
        lagDays: dependency.lagDays,
      })),
      calendar,
    });

    return new Map(
      scheduled.map((task) => [
        task.id,
        { scheduledStart: task.scheduledStart, scheduledEnd: task.scheduledEnd },
      ]),
    );
  } catch (error) {
    if (error instanceof ScheduleError) return null;
    throw error;
  }
}

/** Hitung perubahan saat bar di-drag (mode geser). */
export function proposedMoveStart(
  calendar: ProjectCalendar,
  original: Task,
  deltaDays: number,
): string {
  return nextWorkingDay(calendar, addDays(original.scheduledStart, deltaDays));
}

/** Hitung perubahan saat tepi kanan bar ditarik (mode resize). */
export function proposedResizeDuration(
  calendar: ProjectCalendar,
  original: Task,
  deltaDays: number,
): number {
  const newEnd = addDays(original.scheduledEnd, deltaDays);
  return Math.max(1, workingDaysBetween(calendar, original.scheduledStart, newEnd));
}
