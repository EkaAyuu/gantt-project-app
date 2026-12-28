import { describe, expect, it } from "vitest";
import { createCalendar } from "./calendar.js";
import {
  computeProjectCost,
  computeTaskCost,
  dailyRate,
  detectOverAllocation,
  formatRupiah,
} from "./cost.js";
import type { ScheduledTask } from "./types.js";

const calendar = createCalendar();

function makeScheduled(
  overrides: Partial<ScheduledTask> & { id: string },
): ScheduledTask {
  return {
    parentId: null,
    position: 0,
    name: overrides.id,
    startDate: "2026-10-19",
    durationDays: 1,
    priority: "MEDIUM",
    color: "#0F766E",
    progress: 0,
    scheduledStart: "2026-10-19",
    scheduledEnd: "2026-10-19",
    isParent: false,
    depth: 0,
    ...overrides,
  };
}

const resources = [
  { id: "r1", salary: 22_000_000 },
  { id: "r2", salary: 11_000_000 },
];

describe("dailyRate dan computeTaskCost", () => {
  it("tarif harian = gaji / 22", () => {
    expect(dailyRate(22_000_000)).toBe(1_000_000);
  });

  it("biaya tugas memperhitungkan durasi dan persen alokasi", () => {
    const cost = computeTaskCost(
      { id: "t1", durationDays: 3 },
      [
        { taskId: "t1", resourceId: "r1", allocationPercent: 100 },
        { taskId: "t1", resourceId: "r2", allocationPercent: 50 },
      ],
      resources,
    );
    // r1: 1.000.000 * 3 * 1 = 3.000.000; r2: 500.000 * 3 * 0.5 = 750.000
    expect(cost.total).toBe(3_750_000);
    expect(cost.breakdown).toHaveLength(2);
  });

  it("mengabaikan alokasi untuk tugas lain", () => {
    const cost = computeTaskCost(
      { id: "t1", durationDays: 2 },
      [{ taskId: "t2", resourceId: "r1", allocationPercent: 100 }],
      resources,
    );
    expect(cost.total).toBe(0);
  });
});

describe("computeProjectCost", () => {
  it("hanya menjumlahkan tugas daun", () => {
    const tasks = [
      makeScheduled({ id: "P", isParent: true, durationDays: 10 }),
      makeScheduled({ id: "t1", durationDays: 3, scheduledStart: "2026-10-19", scheduledEnd: "2026-10-21" }),
    ];
    const assignments = [
      { taskId: "P", resourceId: "r1", allocationPercent: 100 },
      { taskId: "t1", resourceId: "r1", allocationPercent: 100 },
    ];
    const projectCost = computeProjectCost(tasks, assignments, resources);
    expect(projectCost.total).toBe(3_000_000);
    expect(projectCost.tasks).toHaveLength(1);
  });
});

describe("formatRupiah", () => {
  it("memformat dengan pemisah ribuan bahasa Indonesia", () => {
    expect(formatRupiah(1_250_000)).toBe("Rp 1.250.000");
    expect(formatRupiah(999.6)).toBe("Rp 1.000");
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(-500)).toBe("Rp -500");
  });
});

describe("detectOverAllocation", () => {
  it("menandai hari dengan total alokasi lebih dari 100%", () => {
    const tasks = [
      makeScheduled({ id: "t1", durationDays: 2, scheduledStart: "2026-10-19", scheduledEnd: "2026-10-20" }),
      makeScheduled({ id: "t2", durationDays: 2, scheduledStart: "2026-10-19", scheduledEnd: "2026-10-20" }),
    ];
    const warnings = detectOverAllocation({
      tasks,
      calendar,
      assignments: [
        { taskId: "t1", resourceId: "r1", allocationPercent: 60 },
        { taskId: "t2", resourceId: "r1", allocationPercent: 60 },
      ],
    });

    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toMatchObject({
      resourceId: "r1",
      date: "2026-10-19",
      totalPercent: 120,
      taskIds: ["t1", "t2"],
    });
  });

  it("tidak memberi peringatan bila total tepat 100%", () => {
    const tasks = [
      makeScheduled({ id: "t1", scheduledStart: "2026-10-19", scheduledEnd: "2026-10-19" }),
      makeScheduled({ id: "t2", scheduledStart: "2026-10-19", scheduledEnd: "2026-10-19" }),
    ];
    const warnings = detectOverAllocation({
      tasks,
      calendar,
      assignments: [
        { taskId: "t1", resourceId: "r1", allocationPercent: 50 },
        { taskId: "t2", resourceId: "r1", allocationPercent: 50 },
      ],
    });
    expect(warnings).toEqual([]);
  });

  it("tidak memberi peringatan bila tugas tidak tumpang tindih", () => {
    const tasks = [
      makeScheduled({ id: "t1", scheduledStart: "2026-10-19", scheduledEnd: "2026-10-19" }),
      makeScheduled({ id: "t2", scheduledStart: "2026-10-20", scheduledEnd: "2026-10-20" }),
    ];
    const warnings = detectOverAllocation({
      tasks,
      calendar,
      assignments: [
        { taskId: "t1", resourceId: "r1", allocationPercent: 100 },
        { taskId: "t2", resourceId: "r1", allocationPercent: 100 },
      ],
    });
    expect(warnings).toEqual([]);
  });

  it("mengabaikan akhir pekan saat menghitung beban", () => {
    const tasks = [
      makeScheduled({ id: "t1", durationDays: 3, scheduledStart: "2026-10-23", scheduledEnd: "2026-10-27" }),
    ];
    const warnings = detectOverAllocation({
      tasks,
      calendar,
      assignments: [{ taskId: "t1", resourceId: "r1", allocationPercent: 100 }],
    });
    expect(warnings).toEqual([]);
  });
});
