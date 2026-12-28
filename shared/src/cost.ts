import { eachWorkingDay, type ProjectCalendar } from "./calendar.js";
import type { OverAllocationDay, ScheduledTask } from "./types.js";

/** Hari kerja per bulan untuk menghitung tarif harian. */
export const WORKING_DAYS_PER_MONTH = 22;

export function dailyRate(salary: number): number {
  return salary / WORKING_DAYS_PER_MONTH;
}

export interface CostAssignmentInput {
  taskId: string;
  resourceId: string;
  allocationPercent: number;
}

export interface CostResourceInput {
  id: string;
  salary: number;
}

export interface AssignmentCost {
  resourceId: string;
  allocationPercent: number;
  amount: number;
}

export interface TaskCost {
  taskId: string;
  total: number;
  breakdown: AssignmentCost[];
}

/** Biaya satu tugas dari seluruh alokasinya. */
export function computeTaskCost(
  task: Pick<ScheduledTask, "id" | "durationDays">,
  assignments: readonly CostAssignmentInput[],
  resources: readonly CostResourceInput[],
): TaskCost {
  const resourceById = new Map(resources.map((resource) => [resource.id, resource]));
  const breakdown: AssignmentCost[] = [];
  let total = 0;

  for (const assignment of assignments) {
    if (assignment.taskId !== task.id) continue;
    const resource = resourceById.get(assignment.resourceId);
    if (!resource) continue;
    const amount =
      dailyRate(resource.salary) *
      task.durationDays *
      (assignment.allocationPercent / 100);
    breakdown.push({
      resourceId: assignment.resourceId,
      allocationPercent: assignment.allocationPercent,
      amount,
    });
    total += amount;
  }

  return { taskId: task.id, total, breakdown };
}

export interface ProjectCost {
  total: number;
  tasks: TaskCost[];
}

/** Total biaya proyek dari seluruh tugas daun. */
export function computeProjectCost(
  tasks: readonly ScheduledTask[],
  assignments: readonly CostAssignmentInput[],
  resources: readonly CostResourceInput[],
): ProjectCost {
  const taskCosts = tasks
    .filter((task) => !task.isParent)
    .map((task) => computeTaskCost(task, assignments, resources));

  return {
    total: taskCosts.reduce((sum, taskCost) => sum + taskCost.total, 0),
    tasks: taskCosts,
  };
}

/** Format rupiah tanpa pecahan, mis. `Rp 1.250.000`. */
export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const digits = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return rounded < 0 ? `Rp -${digits}` : `Rp ${digits}`;
}

/**
 * Hari kerja saat total alokasi seorang resource melebihi 100%.
 * Hanya tugas daun yang diperhitungkan.
 */
export function detectOverAllocation(input: {
  tasks: readonly ScheduledTask[];
  assignments: readonly CostAssignmentInput[];
  calendar: ProjectCalendar;
}): OverAllocationDay[] {
  const { tasks, assignments, calendar } = input;
  const leafIds = new Set(
    tasks.filter((task) => !task.isParent).map((task) => task.id),
  );
  const dailyLoad = new Map<string, { totalPercent: number; taskIds: Set<string> }>();

  for (const assignment of assignments) {
    if (!leafIds.has(assignment.taskId)) continue;
    const task = tasks.find((candidate) => candidate.id === assignment.taskId);
    if (!task) continue;

    for (const date of eachWorkingDay(calendar, task.scheduledStart, task.scheduledEnd)) {
      const key = `${assignment.resourceId}|${date}`;
      const load = dailyLoad.get(key) ?? {
        totalPercent: 0,
        taskIds: new Set<string>(),
      };
      load.totalPercent += assignment.allocationPercent;
      load.taskIds.add(task.id);
      dailyLoad.set(key, load);
    }
  }

  const warnings: OverAllocationDay[] = [];
  for (const [key, load] of dailyLoad) {
    if (load.totalPercent <= 100) continue;
    const separatorIndex = key.lastIndexOf("|");
    warnings.push({
      resourceId: key.slice(0, separatorIndex),
      date: key.slice(separatorIndex + 1),
      totalPercent: load.totalPercent,
      taskIds: [...load.taskIds].sort(),
    });
  }

  warnings.sort(
    (a, b) => a.resourceId.localeCompare(b.resourceId) || a.date.localeCompare(b.date),
  );
  return warnings;
}
