/** Tipe domain bersama server dan client. */

/** Tanggal diskalakan sebagai string ISO `YYYY-MM-DD` (UTC murni, tanpa zona waktu). */
export type ISODate = string;

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
};

export const DEPENDENCY_TYPES = ["FS", "SS"] as const;
export type DependencyType = (typeof DEPENDENCY_TYPES)[number];

/** Endpoint `GET /api/health`. */
export interface HealthResponse {
  status: "ok";
  /** Waktu server dalam format ISO 8601. */
  timestamp: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  startDate: ISODate;
  /** Daftar hari akhir pekan, misalnya `"0,6"` (0 = Minggu ... 6 = Sabtu). */
  weekendDays: string;
  createdAt: string;
}

export interface Holiday {
  id: string;
  projectId: string;
  date: ISODate;
  name: string;
}

export interface Task {
  id: string;
  projectId: string;
  parentId: string | null;
  /** Urutan di antara saudara. */
  position: number;
  name: string;
  description: string | null;
  durationDays: number;
  /** Batas mulai paling awal. */
  startDate: ISODate;
  scheduledStart: ISODate;
  scheduledEnd: ISODate;
  priority: Priority;
  color: string;
  progress: number;
  optimisticDays: number | null;
  pessimisticDays: number | null;
}

export interface Dependency {
  id: string;
  predecessorId: string;
  successorId: string;
  type: DependencyType;
  /** Jeda dalam hari kerja, boleh negatif. */
  lagDays: number;
}

export interface Resource {
  id: string;
  projectId: string;
  name: string;
  email: string;
  role: string;
  /** Gaji per bulan dalam rupiah. */
  salary: number;
}

export interface Assignment {
  id: string;
  taskId: string;
  resourceId: string;
  allocationPercent: number;
}

export interface OverAllocationDay {
  resourceId: string;
  date: ISODate;
  totalPercent: number;
  taskIds: string[];
}

/** Respons register dan login. */
export interface AuthResponse {
  token: string;
  user: User;
}

/** Detail proyek lengkap yang dikembalikan `GET /projects/:id`. */
export interface ProjectSnapshot {
  project: Project;
  tasks: Task[];
  dependencies: Dependency[];
  resources: Resource[];
  assignments: Assignment[];
  holidays: Holiday[];
}

export interface AnalysisSummary {
  startDate: ISODate;
  endDate: ISODate;
  totalWorkingDays: number;
  totalCost: number;
  criticalTaskCount: number;
}

export interface AnalysisTask {
  id: string;
  name: string;
  durationDays: number;
  scheduledStart: ISODate;
  scheduledEnd: ISODate;
  es: number;
  ef: number;
  ls: number;
  lf: number;
  totalFloat: number;
  isCritical: boolean;
  optimisticDays: number | null;
  pessimisticDays: number | null;
  /** Estimasi PERT; null bila salah satu estimasi belum diisi. */
  expectedDays: number | null;
  variance: number | null;
  /** Kolom diagram PERT (kedalaman jalur terpanjang). */
  pertColumn: number;
}

export interface AnalysisResourceLoad {
  resourceId: string;
  name: string;
  role: string;
  totalCost: number;
  overAllocation: OverAllocationDay[];
}

/** Respons `GET /projects/:id/analysis`. */
export interface AnalysisResponse {
  summary: AnalysisSummary;
  tasks: AnalysisTask[];
  criticalPath: string[];
  pert: {
    expectedDuration: number | null;
    totalVariance: number | null;
    standardDeviation: number | null;
  };
  costs: {
    total: number;
    tasks: { taskId: string; total: number }[];
  };
  resources: AnalysisResourceLoad[];
  overAllocation: OverAllocationDay[];
}

/** Masukan mesin penjadwalan untuk satu tugas. */
export interface ScheduleTaskInput {
  id: string;
  parentId: string | null;
  position: number;
  name: string;
  description?: string | null;
  /** Batas mulai paling awal. */
  startDate: ISODate;
  durationDays: number;
  priority: Priority;
  color: string;
  progress: number;
  optimisticDays?: number | null;
  pessimisticDays?: number | null;
}

/** Masukan mesin penjadwalan untuk satu dependensi. */
export interface ScheduleDependencyInput {
  predecessorId: string;
  successorId: string;
  type: DependencyType;
  lagDays: number;
}

/** Hasil penjadwalan: tugas ditambah tanggal hasil hitung mesin. */
export interface ScheduledTask extends ScheduleTaskInput {
  scheduledStart: ISODate;
  scheduledEnd: ISODate;
  /** Tugas induk (punya anak); field jadwalnya hasil roll-up. */
  isParent: boolean;
  /** 0 untuk tugas akar, maksimal 2 (tiga level). */
  depth: number;
}
