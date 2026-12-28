import { describe, expect, it } from "vitest";
import { createCalendar } from "./calendar.js";
import { computeCriticalPath, workingDayOrdinal } from "./cpm.js";
import { scheduleProject } from "./scheduler.js";
import type {
  CpmTaskResult,
} from "./cpm.js";
import type {
  ScheduleDependencyInput,
  ScheduleTaskInput,
  ScheduledTask,
} from "./types.js";

const calendar = createCalendar();

function makeTask(
  overrides: Partial<ScheduleTaskInput> & { id: string },
): ScheduleTaskInput {
  return {
    parentId: null,
    position: 0,
    name: overrides.id,
    startDate: "2026-10-19",
    durationDays: 1,
    priority: "MEDIUM",
    color: "#0F766E",
    progress: 0,
    ...overrides,
  };
}

function dep(
  predecessorId: string,
  successorId: string,
  type: "FS" | "SS" = "FS",
  lagDays = 0,
): ScheduleDependencyInput {
  return { predecessorId, successorId, type, lagDays };
}

function resultById(results: readonly CpmTaskResult[]): Map<string, CpmTaskResult> {
  return new Map(results.map((result) => [result.taskId, result]));
}

describe("vektor uji CPM (6.11)", () => {
  // A(3) → B(2), A → C(5), B dan C → D(1), semua FS lag 0, mulai Senin 2026-10-19.
  const dependencies: ScheduleDependencyInput[] = [
    dep("A", "B"),
    dep("A", "C"),
    dep("B", "D"),
    dep("C", "D"),
  ];
  const scheduled: ScheduledTask[] = scheduleProject({
    tasks: [
      makeTask({ id: "A", position: 0, durationDays: 3 }),
      makeTask({ id: "B", position: 1, durationDays: 2 }),
      makeTask({ id: "C", position: 2, durationDays: 5 }),
      makeTask({ id: "D", position: 3, durationDays: 1 }),
    ],
    dependencies,
    calendar,
  });
  const cpm = computeCriticalPath({
    tasks: scheduled,
    dependencies,
    calendar,
    projectStart: "2026-10-19",
  });
  const results = resultById(cpm.tasks);

  it("PE = 8 dan tanggal selesai proyek 2026-10-29", () => {
    expect(cpm.projectEndOrdinal).toBe(8);
    expect(cpm.projectEnd).toBe("2026-10-29");
  });

  it("A, C, D kritis; B punya float 3", () => {
    expect(results.get("A")).toMatchObject({ es: 0, ef: 2, ls: 0, lf: 2, totalFloat: 0, isCritical: true });
    expect(results.get("B")).toMatchObject({ es: 3, ef: 4, ls: 6, lf: 7, totalFloat: 3, isCritical: false });
    expect(results.get("C")).toMatchObject({ es: 3, ef: 7, ls: 3, lf: 7, totalFloat: 0, isCritical: true });
    expect(results.get("D")).toMatchObject({ es: 8, ef: 8, ls: 8, lf: 8, totalFloat: 0, isCritical: true });
  });

  it("jalur kritis diurutkan menurut ES", () => {
    expect(cpm.criticalPath).toEqual(["A", "C", "D"]);
  });
});

describe("proyek tanpa tugas daun", () => {
  it("mengembalikan hasil kosong", () => {
    const cpm = computeCriticalPath({
      tasks: [],
      dependencies: [],
      calendar,
      projectStart: "2026-10-19",
    });
    expect(cpm.tasks).toEqual([]);
    expect(cpm.criticalPath).toEqual([]);
    expect(cpm.projectEndOrdinal).toBe(0);
    expect(cpm.projectEnd).toBe("2026-10-19");
  });
});

describe("workingDayOrdinal", () => {
  it("ordinal 0 pada awal proyek dan naik per hari kerja", () => {
    expect(workingDayOrdinal(calendar, "2026-10-19", "2026-10-19")).toBe(0);
    expect(workingDayOrdinal(calendar, "2026-10-19", "2026-10-20")).toBe(1);
    expect(workingDayOrdinal(calendar, "2026-10-19", "2026-10-26")).toBe(5);
  });

  it("negatif untuk tanggal sebelum awal proyek", () => {
    expect(workingDayOrdinal(calendar, "2026-10-19", "2026-10-18")).toBe(-1);
    expect(workingDayOrdinal(calendar, "2026-10-19", "2026-10-16")).toBe(-1);
  });
});

describe("SS dengan lag pada CPM", () => {
  it("lag SS memperpanjang LF predecessor sesuai rumus", () => {
    // A durasi 3 mulai 19 (selesai 21); B durasi 1 SS lag 2 dari A → mulai 21.
    const dependencies = [dep("A", "B", "SS", 2)];
    const scheduled = scheduleProject({
      tasks: [
        makeTask({ id: "A", position: 0, durationDays: 3 }),
        makeTask({ id: "B", position: 1, durationDays: 1 }),
      ],
      dependencies,
      calendar,
    });
    const cpm = computeCriticalPath({
      tasks: scheduled,
      dependencies,
      calendar,
      projectStart: "2026-10-19",
    });
    const results = resultById(cpm.tasks);
    expect(results.get("B")).toMatchObject({ es: 2, ef: 2 });
    expect(results.get("A")).toMatchObject({ es: 0, ef: 2, ls: 0, lf: 2, isCritical: true });
    expect(results.get("B")?.isCritical).toBe(true);
  });
});
