import {
  nextWorkingDay,
  shiftWorkingDays,
  workingDaysBetween,
  type ProjectCalendar,
} from "./calendar.js";
import { maxISODate, minISODate } from "./dates.js";
import type {
  ISODate,
  ScheduleDependencyInput,
  ScheduleTaskInput,
  ScheduledTask,
} from "./types.js";

/** Kedalaman maksimal hierarki tugas: 3 level (indeks 0, 1, 2). */
export const MAX_TASK_DEPTH = 3;

export type ScheduleErrorCode =
  | "DUPLICATE_TASK_ID"
  | "UNKNOWN_TASK_REFERENCE"
  | "INVALID_HIERARCHY"
  | "TASK_DEPTH_EXCEEDED"
  | "INVALID_DURATION"
  | "SELF_DEPENDENCY"
  | "DEPENDENCY_ON_SUMMARY"
  | "CYCLE_DETECTED";

export class ScheduleError extends Error {
  readonly code: ScheduleErrorCode;

  constructor(code: ScheduleErrorCode, message: string) {
    super(message);
    this.name = "ScheduleError";
    this.code = code;
  }
}

/**
 * Urutkan tugas daun secara topologis (algoritma Kahn).
 * Melempar `ScheduleError` berkode `CYCLE_DETECTED` bila ada siklus.
 */
export function sortLeavesTopologically(
  taskIds: readonly string[],
  dependencies: readonly ScheduleDependencyInput[],
): string[] {
  const ids = new Set(taskIds);
  const indegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();

  for (const id of taskIds) {
    indegree.set(id, 0);
    outgoing.set(id, []);
  }

  for (const dependency of dependencies) {
    if (!ids.has(dependency.predecessorId) || !ids.has(dependency.successorId)) {
      continue;
    }
    outgoing.get(dependency.predecessorId)?.push(dependency.successorId);
    indegree.set(
      dependency.successorId,
      (indegree.get(dependency.successorId) ?? 0) + 1,
    );
  }

  const queue = taskIds.filter((id) => (indegree.get(id) ?? 0) === 0);
  const order: string[] = [];

  while (queue.length > 0) {
    const id = queue.shift();
    if (id === undefined) break;
    order.push(id);

    for (const successor of outgoing.get(id) ?? []) {
      const remaining = (indegree.get(successor) ?? 0) - 1;
      indegree.set(successor, remaining);
      if (remaining === 0) queue.push(successor);
    }
  }

  if (order.length !== taskIds.length) {
    const stuck = taskIds.filter((id) => !order.includes(id));
    throw new ScheduleError(
      "CYCLE_DETECTED",
      `Dependensi membentuk siklus: ${stuck.join(", ")}`,
    );
  }

  return order;
}

export interface ScheduleInput {
  tasks: readonly ScheduleTaskInput[];
  dependencies: readonly ScheduleDependencyInput[];
  calendar: ProjectCalendar;
}

interface ComputedSchedule {
  scheduledStart: ISODate;
  scheduledEnd: ISODate;
  durationDays: number;
  progress: number;
}

/**
 * Hitung `scheduledStart`/`scheduledEnd` seluruh tugas dan roll-up tugas induk.
 * Hasil diurutkan menurut urutan pohon (saudara menurut `position`).
 */
export function scheduleProject(input: ScheduleInput): ScheduledTask[] {
  const { tasks, dependencies, calendar } = input;

  const tasksById = new Map<string, ScheduleTaskInput>();
  for (const task of tasks) {
    if (tasksById.has(task.id)) {
      throw new ScheduleError("DUPLICATE_TASK_ID", `ID tugas duplikat: ${task.id}`);
    }
    if (!Number.isInteger(task.durationDays) || task.durationDays < 1) {
      throw new ScheduleError(
        "INVALID_DURATION",
        `Durasi tugas ${task.id} harus bilangan bulat minimal 1 hari`,
      );
    }
    tasksById.set(task.id, task);
  }

  const childrenByParent = new Map<string, ScheduleTaskInput[]>();
  for (const task of tasks) {
    if (task.parentId === null) continue;
    if (task.parentId === task.id) {
      throw new ScheduleError(
        "INVALID_HIERARCHY",
        `Tugas ${task.id} tidak boleh menjadi induk dirinya sendiri`,
      );
    }
    if (!tasksById.has(task.parentId)) {
      throw new ScheduleError(
        "UNKNOWN_TASK_REFERENCE",
        `Tugas induk ${task.parentId} tidak ditemukan`,
      );
    }
    const siblings = childrenByParent.get(task.parentId) ?? [];
    siblings.push(task);
    childrenByParent.set(task.parentId, siblings);
  }

  const depthById = new Map<string, number>();
  for (const task of tasks) {
    let depth = 0;
    let parentId = task.parentId;
    const visited = new Set<string>([task.id]);

    while (parentId !== null) {
      if (visited.has(parentId)) {
        throw new ScheduleError(
          "INVALID_HIERARCHY",
          `Hierarki tugas membentuk siklus pada ${parentId}`,
        );
      }
      visited.add(parentId);
      const parent = tasksById.get(parentId);
      if (!parent) {
        throw new ScheduleError(
          "UNKNOWN_TASK_REFERENCE",
          `Tugas induk ${parentId} tidak ditemukan`,
        );
      }
      depth += 1;
      if (depth >= MAX_TASK_DEPTH) {
        throw new ScheduleError(
          "TASK_DEPTH_EXCEEDED",
          `Kedalaman tugas melebihi ${MAX_TASK_DEPTH} level pada ${task.id}`,
        );
      }
      parentId = parent.parentId;
    }

    depthById.set(task.id, depth);
  }

  const isParent = (taskId: string): boolean => childrenByParent.has(taskId);
  const leafTasks = tasks.filter((task) => !isParent(task.id));
  const leafIds = leafTasks.map((task) => task.id);
  const leafIdSet = new Set(leafIds);

  for (const dependency of dependencies) {
    if (dependency.predecessorId === dependency.successorId) {
      throw new ScheduleError(
        "SELF_DEPENDENCY",
        "Tugas tidak boleh bergantung pada dirinya sendiri",
      );
    }
    if (
      !leafIdSet.has(dependency.predecessorId) ||
      !leafIdSet.has(dependency.successorId)
    ) {
      throw new ScheduleError(
        "DEPENDENCY_ON_SUMMARY",
        "Dependensi hanya boleh antar tugas daun (bukan tugas induk)",
      );
    }
  }

  const order = sortLeavesTopologically(leafIds, dependencies);

  const incomingBySuccessor = new Map<string, ScheduleDependencyInput[]>();
  for (const dependency of dependencies) {
    const list = incomingBySuccessor.get(dependency.successorId) ?? [];
    list.push(dependency);
    incomingBySuccessor.set(dependency.successorId, list);
  }

  const computed = new Map<string, ComputedSchedule>();

  for (const taskId of order) {
    const task = tasksById.get(taskId);
    if (!task) continue;

    let earliestStart = task.startDate;
    for (const dependency of incomingBySuccessor.get(taskId) ?? []) {
      const predecessor = computed.get(dependency.predecessorId);
      if (!predecessor) {
        throw new ScheduleError(
          "UNKNOWN_TASK_REFERENCE",
          `Predecessor ${dependency.predecessorId} belum dijadwalkan`,
        );
      }
      const bound =
        dependency.type === "FS"
          ? shiftWorkingDays(
              calendar,
              predecessor.scheduledEnd,
              1 + dependency.lagDays,
            )
          : shiftWorkingDays(
              calendar,
              predecessor.scheduledStart,
              dependency.lagDays,
            );
      earliestStart = maxISODate(earliestStart, bound);
    }

    const scheduledStart = nextWorkingDay(calendar, earliestStart);
    const scheduledEnd = shiftWorkingDays(
      calendar,
      scheduledStart,
      task.durationDays - 1,
    );

    computed.set(taskId, {
      scheduledStart,
      scheduledEnd,
      durationDays: task.durationDays,
      progress: task.progress,
    });
  }

  const parents = tasks
    .filter((task) => isParent(task.id))
    .sort((a, b) => (depthById.get(b.id) ?? 0) - (depthById.get(a.id) ?? 0));

  for (const parent of parents) {
    const children = childrenByParent.get(parent.id) ?? [];
    const childSchedules = children.map((child) => {
      const schedule = computed.get(child.id);
      if (!schedule) {
        throw new ScheduleError(
          "UNKNOWN_TASK_REFERENCE",
          `Jadwal anak dari ${parent.id} tidak ditemukan`,
        );
      }
      return schedule;
    });

    let scheduledStart = childSchedules[0]?.scheduledStart ?? parent.startDate;
    let scheduledEnd = childSchedules[0]?.scheduledEnd ?? parent.startDate;
    let totalWeight = 0;
    let weightedProgress = 0;

    for (const schedule of childSchedules) {
      scheduledStart = minISODate(scheduledStart, schedule.scheduledStart);
      scheduledEnd = maxISODate(scheduledEnd, schedule.scheduledEnd);
      totalWeight += schedule.durationDays;
      weightedProgress += schedule.progress * schedule.durationDays;
    }

    computed.set(parent.id, {
      scheduledStart,
      scheduledEnd,
      durationDays: workingDaysBetween(calendar, scheduledStart, scheduledEnd),
      progress: totalWeight > 0 ? Math.round(weightedProgress / totalWeight) : 0,
    });
  }

  const scheduledTasks: ScheduledTask[] = tasks.map((task) => {
    const schedule = computed.get(task.id);
    if (!schedule) {
      throw new ScheduleError(
        "UNKNOWN_TASK_REFERENCE",
        `Jadwal tugas ${task.id} tidak ditemukan`,
      );
    }
    return {
      ...task,
      scheduledStart: schedule.scheduledStart,
      scheduledEnd: schedule.scheduledEnd,
      durationDays: schedule.durationDays,
      progress: schedule.progress,
      isParent: isParent(task.id),
      depth: depthById.get(task.id) ?? 0,
    };
  });

  return sortTreeOrder(scheduledTasks);
}

/** Urutkan tugas menurut urutan pohon (induk lalu anak-anaknya). */
function sortTreeOrder(tasks: readonly ScheduledTask[]): ScheduledTask[] {
  const byParent = new Map<string | null, ScheduledTask[]>();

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

  const ordered: ScheduledTask[] = [];

  function walk(parentId: string | null): void {
    for (const task of byParent.get(parentId) ?? []) {
      ordered.push(task);
      walk(task.id);
    }
  }

  walk(null);
  return ordered;
}
