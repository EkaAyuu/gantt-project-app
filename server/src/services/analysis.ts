import {
  computeCriticalPath,
  computePertColumns,
  computePertEstimates,
  computeProjectCost,
  createCalendar,
  criticalPathUncertainty,
  detectOverAllocation,
  parseWeekendDays,
  type AnalysisResponse,
  type AnalysisTask,
  type ProjectSnapshot,
  type ScheduleDependencyInput,
  type ScheduledTask,
} from "@gantt/shared";
import type { Project as ProjectRecord } from "@prisma/client";
import { buildProjectSnapshot } from "./snapshot.js";
import { toScheduleInput } from "./recompute.js";

/** Lengkapi tugas snapshot dengan `isParent`/`depth` agar cocok dengan mesin. */
function toScheduledTasks(snapshot: ProjectSnapshot): ScheduledTask[] {
  const parentIds = new Set(
    snapshot.tasks
      .map((task) => task.parentId)
      .filter((parentId): parentId is string => parentId !== null),
  );
  const byId = new Map(snapshot.tasks.map((task) => [task.id, task]));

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

  return snapshot.tasks.map((task) => ({
    ...toScheduleInput(task),
    scheduledStart: task.scheduledStart,
    scheduledEnd: task.scheduledEnd,
    isParent: parentIds.has(task.id),
    depth: depthOf(task.id),
  }));
}

export async function buildAnalysis(project: ProjectRecord): Promise<AnalysisResponse> {
  const snapshot = await buildProjectSnapshot(project);
  const calendar = createCalendar({
    weekendDays: parseWeekendDays(project.weekendDays),
    holidays: snapshot.holidays.map((holiday) => holiday.date),
  });

  const dependencies: ScheduleDependencyInput[] = snapshot.dependencies.map(
    (dependency) => ({
      predecessorId: dependency.predecessorId,
      successorId: dependency.successorId,
      type: dependency.type,
      lagDays: dependency.lagDays,
    }),
  );

  const scheduled = toScheduledTasks(snapshot);
  const scheduledById = new Map(scheduled.map((task) => [task.id, task]));

  const cpm = computeCriticalPath({
    tasks: scheduled,
    dependencies,
    calendar,
    projectStart: project.startDate,
  });

  const estimates = computePertEstimates(scheduled);
  const estimateById = new Map(estimates.map((estimate) => [estimate.taskId, estimate]));

  const leafIds = scheduled.filter((task) => !task.isParent).map((task) => task.id);
  const pertColumns = computePertColumns(leafIds, dependencies);
  const uncertainty = criticalPathUncertainty(estimates, cpm.criticalPath);

  const cost = computeProjectCost(scheduled, snapshot.assignments, snapshot.resources);
  const overAllocation = detectOverAllocation({
    tasks: scheduled,
    assignments: snapshot.assignments,
    calendar,
  });

  const tasks: AnalysisTask[] = cpm.tasks.map((result) => {
    const task = scheduledById.get(result.taskId);
    const estimate = estimateById.get(result.taskId);

    return {
      id: result.taskId,
      name: task?.name ?? result.taskId,
      durationDays: result.durationDays,
      scheduledStart: task?.scheduledStart ?? project.startDate,
      scheduledEnd: task?.scheduledEnd ?? project.startDate,
      es: result.es,
      ef: result.ef,
      ls: result.ls,
      lf: result.lf,
      totalFloat: result.totalFloat,
      isCritical: result.isCritical,
      optimisticDays: task?.optimisticDays ?? null,
      pessimisticDays: task?.pessimisticDays ?? null,
      expectedDays: estimate?.expectedDays ?? null,
      variance: estimate?.variance ?? null,
      pertColumn: pertColumns.get(result.taskId) ?? 0,
    };
  });

  const resourceLoads = snapshot.resources.map((resource) => {
    let totalCost = 0;
    for (const taskCost of cost.tasks) {
      for (const item of taskCost.breakdown) {
        if (item.resourceId === resource.id) totalCost += item.amount;
      }
    }

    return {
      resourceId: resource.id,
      name: resource.name,
      role: resource.role,
      totalCost,
      overAllocation: overAllocation.filter(
        (warning) => warning.resourceId === resource.id,
      ),
    };
  });

  return {
    summary: {
      startDate: project.startDate,
      endDate: cpm.projectEnd,
      totalWorkingDays: cpm.tasks.length > 0 ? cpm.projectEndOrdinal + 1 : 0,
      totalCost: cost.total,
      criticalTaskCount: cpm.criticalPath.length,
    },
    tasks,
    criticalPath: cpm.criticalPath,
    pert: {
      expectedDuration: uncertainty?.expectedDuration ?? null,
      totalVariance: uncertainty?.totalVariance ?? null,
      standardDeviation: uncertainty?.standardDeviation ?? null,
    },
    costs: {
      total: cost.total,
      tasks: cost.tasks.map((taskCost) => ({
        taskId: taskCost.taskId,
        total: taskCost.total,
      })),
    },
    resources: resourceLoads,
    overAllocation,
  };
}
