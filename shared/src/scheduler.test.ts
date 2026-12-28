import { describe, expect, it } from "vitest";
import { createCalendar } from "./calendar.js";
import { scheduleProject, ScheduleError } from "./scheduler.js";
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

function byId(tasks: readonly ScheduledTask[]): Map<string, ScheduledTask> {
  return new Map(tasks.map((task) => [task.id, task]));
}

describe("durasi dan kalender (vektor 6.11)", () => {
  it("mulai Jumat 2026-10-23, durasi 3 → berakhir Selasa 2026-10-27", () => {
    const tasks = scheduleProject({
      tasks: [makeTask({ id: "A", startDate: "2026-10-23", durationDays: 3 })],
      dependencies: [],
      calendar,
    });
    const task = byId(tasks).get("A");
    expect(task?.scheduledStart).toBe("2026-10-23");
    expect(task?.scheduledEnd).toBe("2026-10-27");
  });

  it("FS lag 0 dari tugas di atas → penerus mulai Rabu 2026-10-28", () => {
    const tasks = scheduleProject({
      tasks: [
        makeTask({ id: "A", startDate: "2026-10-23", durationDays: 3 }),
        makeTask({ id: "B", startDate: "2026-10-23", durationDays: 1 }),
      ],
      dependencies: [dep("A", "B", "FS", 0)],
      calendar,
    });
    const task = byId(tasks).get("B");
    expect(task?.scheduledStart).toBe("2026-10-28");
    expect(task?.scheduledEnd).toBe("2026-10-28");
  });

  it("SS lag 2 dari tugas di atas → penerus mulai Selasa 2026-10-27", () => {
    const tasks = scheduleProject({
      tasks: [
        makeTask({ id: "A", startDate: "2026-10-23", durationDays: 3 }),
        makeTask({ id: "B", startDate: "2026-10-19", durationDays: 1 }),
      ],
      dependencies: [dep("A", "B", "SS", 2)],
      calendar,
    });
    const task = byId(tasks).get("B");
    expect(task?.scheduledStart).toBe("2026-10-27");
  });

  it("dengan libur Senin 2026-10-26: mulai Jumat 2026-10-23, durasi 3 → berakhir Rabu 2026-10-28", () => {
    const holidayCalendar = createCalendar({ holidays: ["2026-10-26"] });
    const tasks = scheduleProject({
      tasks: [makeTask({ id: "A", startDate: "2026-10-23", durationDays: 3 })],
      dependencies: [],
      calendar: holidayCalendar,
    });
    const task = byId(tasks).get("A");
    expect(task?.scheduledStart).toBe("2026-10-23");
    expect(task?.scheduledEnd).toBe("2026-10-28");
  });
});

describe("batas mulai dan lag", () => {
  it("memajukan startDate akhir pekan ke hari kerja berikutnya", () => {
    const tasks = scheduleProject({
      tasks: [makeTask({ id: "A", startDate: "2026-10-24", durationDays: 1 })],
      dependencies: [],
      calendar,
    });
    expect(byId(tasks).get("A")?.scheduledStart).toBe("2026-10-26");
  });

  it("startDate hanya batas paling awal; predecessor yang lebih lambat menang", () => {
    const tasks = scheduleProject({
      tasks: [
        makeTask({ id: "A", startDate: "2026-10-19", durationDays: 3 }),
        makeTask({ id: "B", startDate: "2026-10-01", durationDays: 2 }),
      ],
      dependencies: [dep("A", "B")],
      calendar,
    });
    const taskB = byId(tasks).get("B");
    expect(taskB?.scheduledStart).toBe("2026-10-22");
    expect(taskB?.scheduledEnd).toBe("2026-10-23");
  });

  it("menghitung lag FS positif dalam hari kerja", () => {
    const tasks = scheduleProject({
      tasks: [
        makeTask({ id: "A", startDate: "2026-10-19", durationDays: 3 }), // selesai 21
        makeTask({ id: "B", startDate: "2026-10-19", durationDays: 1 }),
      ],
      dependencies: [dep("A", "B", "FS", 2)],
      calendar,
    });
    expect(byId(tasks).get("B")?.scheduledStart).toBe("2026-10-26");
  });

  it("menghitung lag FS negatif", () => {
    const tasks = scheduleProject({
      tasks: [
        makeTask({ id: "A", startDate: "2026-10-19", durationDays: 3 }), // selesai 21
        makeTask({ id: "B", startDate: "2026-10-19", durationDays: 1 }),
      ],
      dependencies: [dep("A", "B", "FS", -1)],
      calendar,
    });
    expect(byId(tasks).get("B")?.scheduledStart).toBe("2026-10-21");
  });

  it("mengambil batas paling lambat dari beberapa predecessor", () => {
    const tasks = scheduleProject({
      tasks: [
        makeTask({ id: "A", startDate: "2026-10-19", durationDays: 1 }),
        makeTask({ id: "C", startDate: "2026-10-19", durationDays: 5 }), // selesai 23
        makeTask({ id: "D", startDate: "2026-10-19", durationDays: 1 }),
      ],
      dependencies: [dep("A", "D", "FS", 0), dep("C", "D", "FS", 0)],
      calendar,
    });
    expect(byId(tasks).get("D")?.scheduledStart).toBe("2026-10-26");
  });
});

describe("tugas induk (summary)", () => {
  const tasks = [
    makeTask({ id: "P", name: "Induk", startDate: "2026-12-01", durationDays: 1, progress: 0 }),
    makeTask({ id: "A", parentId: "P", position: 0, startDate: "2026-10-19", durationDays: 3, progress: 100 }),
    makeTask({ id: "B", parentId: "P", position: 1, startDate: "2026-10-22", durationDays: 1, progress: 0 }),
  ];

  it("menghitung rentang, durasi, dan progres berbobot dari anak", () => {
    const scheduled = byId(scheduleProject({ tasks, dependencies: [], calendar }));
    const parent = scheduled.get("P");
    expect(parent?.isParent).toBe(true);
    expect(parent?.scheduledStart).toBe("2026-10-19");
    expect(parent?.scheduledEnd).toBe("2026-10-22");
    expect(parent?.durationDays).toBe(4);
    expect(parent?.progress).toBe(75); // (100*3 + 0*1) / 4
    expect(parent?.depth).toBe(0);
    expect(scheduled.get("A")?.depth).toBe(1);
  });

  it("memperbarui induk saat jadwal anak bergeser karena libur", () => {
    const holidayCalendar = createCalendar({ holidays: ["2026-10-21"] });
    const scheduled = byId(
      scheduleProject({
        tasks: [
          makeTask({ id: "P", durationDays: 1 }),
          makeTask({ id: "A", parentId: "P", position: 0, startDate: "2026-10-19", durationDays: 3 }),
        ],
        dependencies: [],
        calendar: holidayCalendar,
      }),
    );
    // 19, 20, 22 (21 libur)
    expect(scheduled.get("A")?.scheduledEnd).toBe("2026-10-22");
    expect(scheduled.get("P")?.scheduledEnd).toBe("2026-10-22");
    // 19, 20, 22 (21 libur) = 3 hari kerja
    expect(scheduled.get("P")?.durationDays).toBe(3);
  });

  it("menolak kedalaman lebih dari tiga level", () => {
    const deepTasks = [
      makeTask({ id: "L1" }),
      makeTask({ id: "L2", parentId: "L1" }),
      makeTask({ id: "L3", parentId: "L2" }),
      makeTask({ id: "L4", parentId: "L3" }),
    ];
    expect(() => scheduleProject({ tasks: deepTasks, dependencies: [], calendar })).toThrowError(
      expect.objectContaining({ code: "TASK_DEPTH_EXCEEDED" }),
    );
  });
});

describe("validasi dependensi", () => {
  it("menolak siklus dengan kode CYCLE_DETECTED", () => {
    const tasks = [makeTask({ id: "A" }), makeTask({ id: "B" })];
    try {
      scheduleProject({
        tasks,
        dependencies: [dep("A", "B"), dep("B", "A")],
        calendar,
      });
      throw new Error("seharusnya melempar");
    } catch (error) {
      expect(error).toBeInstanceOf(ScheduleError);
      expect((error as ScheduleError).code).toBe("CYCLE_DETECTED");
    }
  });

  it("menolak dependensi ke diri sendiri", () => {
    expect(() =>
      scheduleProject({
        tasks: [makeTask({ id: "A" })],
        dependencies: [dep("A", "A")],
        calendar,
      }),
    ).toThrowError(expect.objectContaining({ code: "SELF_DEPENDENCY" }));
  });

  it("menolak dependensi pada tugas induk", () => {
    const tasks = [
      makeTask({ id: "P" }),
      makeTask({ id: "A", parentId: "P" }),
      makeTask({ id: "B" }),
    ];
    expect(() =>
      scheduleProject({ tasks, dependencies: [dep("P", "B")], calendar }),
    ).toThrowError(expect.objectContaining({ code: "DEPENDENCY_ON_SUMMARY" }));
  });

  it("menolak durasi kurang dari 1", () => {
    expect(() =>
      scheduleProject({
        tasks: [makeTask({ id: "A", durationDays: 0 })],
        dependencies: [],
        calendar,
      }),
    ).toThrowError(expect.objectContaining({ code: "INVALID_DURATION" }));
  });
});

describe("urutan hasil", () => {
  it("mengurutkan tugas menurut pohon dan posisi saudara", () => {
    const tasks = [
      makeTask({ id: "R2", position: 2 }),
      makeTask({ id: "R1", position: 1 }),
      makeTask({ id: "R1-child", parentId: "R1", position: 0 }),
      makeTask({ id: "R0", position: 0 }),
    ];
    const ordered = scheduleProject({ tasks, dependencies: [], calendar }).map((t) => t.id);
    expect(ordered).toEqual(["R0", "R1", "R1-child", "R2"]);
  });
});
