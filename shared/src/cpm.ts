import { workingDaysBetween, type ProjectCalendar } from "./calendar.js";
import { addDays, compareISODate, maxISODate } from "./dates.js";
import { sortLeavesTopologically } from "./scheduler.js";
import type {
  ISODate,
  ScheduleDependencyInput,
  ScheduledTask,
} from "./types.js";

/**
 * Ordinal hari kerja relatif terhadap awal proyek (ordinal 0).
 * Hari sebelum awal proyek menghasilkan ordinal negatif.
 */
export function workingDayOrdinal(
  calendar: ProjectCalendar,
  projectStart: ISODate,
  date: ISODate,
): number {
  if (compareISODate(date, projectStart) >= 0) {
    return workingDaysBetween(calendar, projectStart, addDays(date, -1));
  }
  return -workingDaysBetween(calendar, addDays(date, 1), projectStart);
}

export interface CpmInput {
  tasks: readonly ScheduledTask[];
  dependencies: readonly ScheduleDependencyInput[];
  calendar: ProjectCalendar;
  /** Tanggal mulai proyek, acuan ordinal hari kerja. */
  projectStart: ISODate;
}

export interface CpmTaskResult {
  taskId: string;
  durationDays: number;
  /** Early start dalam ordinal hari kerja. */
  es: number;
  ef: number;
  ls: number;
  lf: number;
  totalFloat: number;
  isCritical: boolean;
}

export interface CpmResult {
  projectStart: ISODate;
  /** Tanggal selesai paling akhir di antara tugas daun. */
  projectEnd: ISODate;
  /** Ordinal hari kerja akhir proyek (`PE`). */
  projectEndOrdinal: number;
  tasks: CpmTaskResult[];
  /** ID tugas kritis yang terhubung, diurutkan menurut ES. */
  criticalPath: string[];
}

/** Hitung Critical Path (CPM) untuk tugas daun. */
export function computeCriticalPath(input: CpmInput): CpmResult {
  const { tasks, dependencies, calendar, projectStart } = input;
  const leaves = tasks.filter((task) => !task.isParent);
  const leafIds = leaves.map((task) => task.id);

  if (leaves.length === 0) {
    return {
      projectStart,
      projectEnd: projectStart,
      projectEndOrdinal: 0,
      tasks: [],
      criticalPath: [],
    };
  }

  const leavesById = new Map(leaves.map((task) => [task.id, task]));
  const order = sortLeavesTopologically(leafIds, dependencies);

  const dependenciesByPredecessor = new Map<string, ScheduleDependencyInput[]>();
  for (const dependency of dependencies) {
    if (
      !leavesById.has(dependency.predecessorId) ||
      !leavesById.has(dependency.successorId)
    ) {
      continue;
    }
    const list = dependenciesByPredecessor.get(dependency.predecessorId) ?? [];
    list.push(dependency);
    dependenciesByPredecessor.set(dependency.predecessorId, list);
  }

  const earlyStart = new Map<string, number>();
  const earlyFinish = new Map<string, number>();
  let projectEndOrdinal = 0;
  let projectEnd = leaves[0]?.scheduledEnd ?? projectStart;

  for (const taskId of order) {
    const task = leavesById.get(taskId);
    if (!task) continue;

    const es = workingDayOrdinal(calendar, projectStart, task.scheduledStart);
    const ef = es + task.durationDays - 1;

    earlyStart.set(taskId, es);
    earlyFinish.set(taskId, ef);
    if (ef > projectEndOrdinal) projectEndOrdinal = ef;
    projectEnd = maxISODate(projectEnd, task.scheduledEnd);
  }

  const lateStart = new Map<string, number>();
  const lateFinish = new Map<string, number>();

  for (let index = order.length - 1; index >= 0; index -= 1) {
    const taskId = order[index];
    if (taskId === undefined) continue;
    const task = leavesById.get(taskId);
    if (!task) continue;

    const successors = dependenciesByPredecessor.get(taskId) ?? [];
    let lf: number;

    if (successors.length === 0) {
      lf = projectEndOrdinal;
    } else {
      lf = Number.POSITIVE_INFINITY;
      for (const dependency of successors) {
        const successorLs = lateStart.get(dependency.successorId);
        const successorEf = earlyFinish.get(dependency.successorId);
        if (successorLs === undefined || successorEf === undefined) {
          continue;
        }
        const candidate =
          dependency.type === "FS"
            ? successorLs - 1 - dependency.lagDays
            : successorLs - dependency.lagDays + task.durationDays - 1;
        if (candidate < lf) lf = candidate;
      }
      if (!Number.isFinite(lf)) lf = projectEndOrdinal;
    }

    lateFinish.set(taskId, lf);
    lateStart.set(taskId, lf - task.durationDays + 1);
  }

  const results: CpmTaskResult[] = order.map((taskId) => {
    const task = leavesById.get(taskId);
    const es = earlyStart.get(taskId) ?? 0;
    const ef = earlyFinish.get(taskId) ?? 0;
    const ls = lateStart.get(taskId) ?? ef;
    const lf = lateFinish.get(taskId) ?? ef;
    const totalFloat = Math.max(0, ls - es);

    return {
      taskId,
      durationDays: task?.durationDays ?? ef - es + 1,
      es,
      ef,
      ls,
      lf,
      totalFloat,
      isCritical: totalFloat === 0,
    };
  });

  results.sort((a, b) => a.es - b.es || a.ef - b.ef || a.taskId.localeCompare(b.taskId));

  return {
    projectStart,
    projectEnd,
    projectEndOrdinal,
    tasks: results,
    criticalPath: results
      .filter((result) => result.isCritical)
      .map((result) => result.taskId),
  };
}
