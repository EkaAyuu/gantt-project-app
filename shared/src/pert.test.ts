import { describe, expect, it } from "vitest";
import {
  computePertColumns,
  computePertEstimates,
  criticalPathUncertainty,
  durationVariance,
  expectedDuration,
  type PertEstimate,
} from "./pert.js";
import type { ScheduleDependencyInput } from "./types.js";

describe("expectedDuration dan durationVariance", () => {
  it("menghitung te = (o + 4m + p) / 6", () => {
    expect(expectedDuration(8, 10, 15)).toBeCloseTo(10.5, 10);
  });

  it("menghitung variansi ((p - o) / 6)^2", () => {
    expect(durationVariance(8, 15)).toBeCloseTo(49 / 36, 10);
    expect(durationVariance(5, 5)).toBe(0);
  });
});

describe("computePertEstimates", () => {
  it("hanya menghitung tugas daun yang punya optimistis dan pesimistis", () => {
    const estimates = computePertEstimates([
      { id: "A", durationDays: 10, optimisticDays: 8, pessimisticDays: 15, isParent: false },
      { id: "B", durationDays: 4, optimisticDays: null, pessimisticDays: null, isParent: false },
      { id: "C", durationDays: 3, optimisticDays: 2, pessimisticDays: 5, isParent: false },
      { id: "P", durationDays: 20, optimisticDays: 1, pessimisticDays: 2, isParent: true },
    ]);

    expect(estimates.map((estimate) => estimate.taskId)).toEqual(["A", "C"]);
    expect(estimates[0]).toMatchObject({ mostLikelyDays: 10, expectedDays: 10.5 });
    expect(estimates[0]?.variance).toBeCloseTo(49 / 36, 10);
  });
});

describe("computePertColumns", () => {
  it("kolom = kedalaman jalur terpanjang dari node awal", () => {
    const dependencies: ScheduleDependencyInput[] = [
      { predecessorId: "A", successorId: "B", type: "FS", lagDays: 0 },
      { predecessorId: "A", successorId: "C", type: "FS", lagDays: 0 },
      { predecessorId: "B", successorId: "D", type: "FS", lagDays: 0 },
      { predecessorId: "C", successorId: "D", type: "FS", lagDays: 0 },
    ];
    const columns = computePertColumns(["A", "B", "C", "D"], dependencies);
    expect(columns.get("A")).toBe(0);
    expect(columns.get("B")).toBe(1);
    expect(columns.get("C")).toBe(1);
    expect(columns.get("D")).toBe(2);
  });

  it("memakai jalur terpanjang saat ada jalur pendek dan panjang", () => {
    const dependencies: ScheduleDependencyInput[] = [
      { predecessorId: "A", successorId: "D", type: "FS", lagDays: 0 },
      { predecessorId: "A", successorId: "B", type: "FS", lagDays: 0 },
      { predecessorId: "B", successorId: "C", type: "FS", lagDays: 0 },
      { predecessorId: "C", successorId: "D", type: "FS", lagDays: 0 },
    ];
    const columns = computePertColumns(["A", "B", "C", "D"], dependencies);
    expect(columns.get("D")).toBe(3);
  });
});

describe("criticalPathUncertainty", () => {
  const estimates: PertEstimate[] = [
    {
      taskId: "A",
      optimisticDays: 2,
      mostLikelyDays: 3,
      pessimisticDays: 4,
      expectedDays: 3,
      variance: 4 / 36,
    },
    {
      taskId: "C",
      optimisticDays: 3,
      mostLikelyDays: 5,
      pessimisticDays: 9,
      expectedDays: 16 / 3,
      variance: 1,
    },
  ];

  it("menjumlahkan variansi sepanjang jalur kritis", () => {
    const uncertainty = criticalPathUncertainty(estimates, ["A", "C"]);
    expect(uncertainty).not.toBeNull();
    expect(uncertainty?.totalVariance).toBeCloseTo(4 / 36 + 1, 10);
    expect(uncertainty?.standardDeviation).toBeCloseTo(Math.sqrt(4 / 36 + 1), 10);
    expect(uncertainty?.expectedDuration).toBeCloseTo(3 + 16 / 3, 10);
  });

  it("mengembalikan null bila ada node kritis tanpa estimasi", () => {
    expect(criticalPathUncertainty(estimates, ["A", "D"])).toBeNull();
    expect(criticalPathUncertainty(estimates, [])).toBeNull();
  });
});
