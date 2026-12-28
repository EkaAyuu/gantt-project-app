import type {
  AnalysisResponse,
  Dependency,
  Holiday,
  ProjectSnapshot,
  Task,
} from "@gantt/shared";

/**
 * Potongan data seed Bagian 9 (proyek mulai 2026-10-19, akhir pekan Sabtu–Minggu)
 * dengan jadwal hasil mesin `shared`. Dipakai test komponen Gantt dan PERT.
 */
export const SEED_START = "2026-10-19";

function task(
  id: string,
  name: string,
  parentId: string | null,
  position: number,
  durationDays: number,
  startDate: string,
  scheduledStart: string,
  scheduledEnd: string,
  color: string,
): Task {
  return {
    id,
    projectId: "project-1",
    parentId,
    position,
    name,
    description: null,
    durationDays,
    startDate,
    scheduledStart,
    scheduledEnd,
    priority: "HIGH",
    color,
    progress: 50,
    optimisticDays: null,
    pessimisticDays: null,
  };
}

export const seedTasks: Task[] = [
  task("plan", "Perencanaan", null, 0, 7, SEED_START, "2026-10-19", "2026-10-27", "#0F766E"),
  task(
    "kickoff",
    "Kickoff dan kebutuhan",
    "plan",
    0,
    3,
    SEED_START,
    "2026-10-19",
    "2026-10-21",
    "#0F766E",
  ),
  task(
    "spec",
    "Penyusunan spesifikasi",
    "plan",
    1,
    4,
    SEED_START,
    "2026-10-22",
    "2026-10-27",
    "#0F766E",
  ),
  task("design", "Desain", null, 1, 5, SEED_START, "2026-10-26", "2026-10-30", "#2563EB"),
  task(
    "wireframe",
    "Riset dan wireframe",
    "design",
    0,
    5,
    SEED_START,
    "2026-10-26",
    "2026-10-30",
    "#2563EB",
  ),
];

export const seedDependencies: Dependency[] = [
  {
    id: "dep-fs",
    predecessorId: "kickoff",
    successorId: "spec",
    type: "FS",
    lagDays: 0,
  },
  {
    id: "dep-ss",
    predecessorId: "spec",
    successorId: "wireframe",
    type: "SS",
    lagDays: 2,
  },
];

export const seedHolidays: Holiday[] = [
  { id: "holiday-1", projectId: "project-1", date: "2026-11-11", name: "Libur internal" },
];

export const seedSnapshot: ProjectSnapshot = {
  project: {
    id: "project-1",
    ownerId: "user-1",
    name: "Pengembangan Aplikasi Mobile Toko Online",
    description: "Proyek contoh",
    startDate: SEED_START,
    weekendDays: "0,6",
    createdAt: "2026-10-01T00:00:00.000Z",
  },
  tasks: seedTasks,
  dependencies: seedDependencies,
  resources: [],
  assignments: [],
  holidays: seedHolidays,
};

/** Analisis kecil: `kickoff` dan `spec` kritis, `wireframe` tidak. */
export const seedAnalysis: AnalysisResponse = {
  summary: {
    startDate: "2026-10-19",
    endDate: "2026-10-30",
    totalWorkingDays: 10,
    totalCost: 12_000_000,
    criticalTaskCount: 2,
  },
  tasks: [
    {
      id: "kickoff",
      name: "Kickoff dan kebutuhan",
      durationDays: 3,
      scheduledStart: "2026-10-19",
      scheduledEnd: "2026-10-21",
      es: 0,
      ef: 3,
      ls: 0,
      lf: 3,
      totalFloat: 0,
      isCritical: true,
      optimisticDays: null,
      pessimisticDays: null,
      expectedDays: null,
      variance: null,
      pertColumn: 0,
    },
    {
      id: "spec",
      name: "Penyusunan spesifikasi",
      durationDays: 4,
      scheduledStart: "2026-10-22",
      scheduledEnd: "2026-10-27",
      es: 3,
      ef: 7,
      ls: 3,
      lf: 7,
      totalFloat: 0,
      isCritical: true,
      optimisticDays: 3,
      pessimisticDays: 6,
      expectedDays: 4.33,
      variance: 0.25,
      pertColumn: 1,
    },
    {
      id: "wireframe",
      name: "Riset dan wireframe",
      durationDays: 5,
      scheduledStart: "2026-10-26",
      scheduledEnd: "2026-10-30",
      es: 5,
      ef: 10,
      ls: 6,
      lf: 11,
      totalFloat: 1,
      isCritical: false,
      optimisticDays: null,
      pessimisticDays: null,
      expectedDays: null,
      variance: null,
      pertColumn: 2,
    },
  ],
  criticalPath: ["kickoff", "spec"],
  pert: {
    expectedDuration: 7.33,
    totalVariance: 0.25,
    standardDeviation: 0.5,
  },
  costs: { total: 12_000_000, tasks: [] },
  resources: [],
  overAllocation: [],
};
