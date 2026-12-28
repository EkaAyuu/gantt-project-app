import { sortLeavesTopologically } from "./scheduler.js";
import type { ScheduleDependencyInput, ScheduledTask } from "./types.js";

export interface PertEstimate {
  taskId: string;
  optimisticDays: number;
  /** Durasi paling mungkin, sama dengan `durationDays`. */
  mostLikelyDays: number;
  pessimisticDays: number;
  /** `te = (o + 4m + p) / 6`. */
  expectedDays: number;
  /** `((p - o) / 6)^2`. */
  variance: number;
}

/** `te = (o + 4m + p) / 6`. */
export function expectedDuration(
  optimisticDays: number,
  mostLikelyDays: number,
  pessimisticDays: number,
): number {
  return (optimisticDays + 4 * mostLikelyDays + pessimisticDays) / 6;
}

/** `variansi = ((p - o) / 6)^2`. */
export function durationVariance(
  optimisticDays: number,
  pessimisticDays: number,
): number {
  const spread = (pessimisticDays - optimisticDays) / 6;
  return spread * spread;
}

/** Estimasi PERT untuk tugas daun yang mengisi optimistis dan pesimistis. */
export function computePertEstimates(
  tasks: readonly Pick<
    ScheduledTask,
    "id" | "durationDays" | "optimisticDays" | "pessimisticDays" | "isParent"
  >[],
): PertEstimate[] {
  const estimates: PertEstimate[] = [];

  for (const task of tasks) {
    if (task.isParent) continue;
    const { optimisticDays, pessimisticDays } = task;
    if (
      optimisticDays === undefined ||
      optimisticDays === null ||
      pessimisticDays === undefined ||
      pessimisticDays === null
    ) {
      continue;
    }
    estimates.push({
      taskId: task.id,
      optimisticDays,
      mostLikelyDays: task.durationDays,
      pessimisticDays,
      expectedDays: expectedDuration(
        optimisticDays,
        task.durationDays,
        pessimisticDays,
      ),
      variance: durationVariance(optimisticDays, pessimisticDays),
    });
  }

  return estimates;
}

/**
 * Kolom PERT: kedalaman jalur terpanjang dari node awal
 * (node awal = kolom 0).
 */
export function computePertColumns(
  taskIds: readonly string[],
  dependencies: readonly ScheduleDependencyInput[],
): Map<string, number> {
  const order = sortLeavesTopologically(taskIds, dependencies);
  const ids = new Set(taskIds);
  const columns = new Map<string, number>();

  for (const id of taskIds) columns.set(id, 0);

  for (const taskId of order) {
    const column = columns.get(taskId) ?? 0;
    for (const dependency of dependencies) {
      if (dependency.predecessorId !== taskId) continue;
      if (!ids.has(dependency.successorId)) continue;
      const current = columns.get(dependency.successorId) ?? 0;
      if (column + 1 > current) columns.set(dependency.successorId, column + 1);
    }
  }

  return columns;
}

export interface PertUncertainty {
  expectedDuration: number;
  totalVariance: number;
  standardDeviation: number;
}

/**
 * Total variansi dan simpangan baku sepanjang jalur kritis.
 * `null` bila jalur kritis kosong atau tidak semua node punya estimasi.
 */
export function criticalPathUncertainty(
  estimates: readonly PertEstimate[],
  criticalPath: readonly string[],
): PertUncertainty | null {
  if (criticalPath.length === 0) return null;

  const byId = new Map(estimates.map((estimate) => [estimate.taskId, estimate]));
  let expected = 0;
  let variance = 0;

  for (const taskId of criticalPath) {
    const estimate = byId.get(taskId);
    if (!estimate) return null;
    expected += estimate.expectedDays;
    variance += estimate.variance;
  }

  return {
    expectedDuration: expected,
    totalVariance: variance,
    standardDeviation: Math.sqrt(variance),
  };
}
