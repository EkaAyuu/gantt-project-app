import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { config as loadEnv } from "dotenv";

loadEnv({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.env"),
  quiet: true,
});

const { prisma } = await import("../src/db.js");
const { recomputeProject } = await import("../src/services/recompute.js");

const PROJECT_ID = "seed-project-mobile";
const PROJECT_START = "2026-10-19";

interface SeedTask {
  id: string;
  parentId: string | null;
  position: number;
  name: string;
  durationDays: number;
  priority: "LOW" | "MEDIUM" | "HIGH";
  color: string;
  progress: number;
  optimisticDays?: number;
  pessimisticDays?: number;
}

const COLORS = {
  perencanaan: "#0F766E",
  desain: "#7C3AED",
  pengembangan: "#2563EB",
  pengujian: "#D97706",
  peluncuran: "#059669",
} as const;

const TASKS: SeedTask[] = [
  { id: "seed-task-1", parentId: null, position: 0, name: "Perencanaan", durationDays: 1, priority: "HIGH", color: COLORS.perencanaan, progress: 0 },
  { id: "seed-task-1-1", parentId: "seed-task-1", position: 0, name: "Kickoff dan kebutuhan", durationDays: 3, priority: "HIGH", color: COLORS.perencanaan, progress: 100 },
  { id: "seed-task-1-2", parentId: "seed-task-1", position: 1, name: "Penyusunan spesifikasi", durationDays: 4, priority: "HIGH", color: COLORS.perencanaan, progress: 60 },

  { id: "seed-task-2", parentId: null, position: 1, name: "Desain", durationDays: 1, priority: "MEDIUM", color: COLORS.desain, progress: 0 },
  { id: "seed-task-2-1", parentId: "seed-task-2", position: 0, name: "Riset dan wireframe", durationDays: 5, priority: "MEDIUM", color: COLORS.desain, progress: 0 },
  { id: "seed-task-2-2", parentId: "seed-task-2", position: 1, name: "Desain UI high-fidelity", durationDays: 6, priority: "MEDIUM", color: COLORS.desain, progress: 0 },

  { id: "seed-task-3", parentId: null, position: 2, name: "Pengembangan", durationDays: 1, priority: "HIGH", color: COLORS.pengembangan, progress: 0 },
  { id: "seed-task-3-1", parentId: "seed-task-3", position: 0, name: "Rancang database dan API", durationDays: 5, priority: "HIGH", color: COLORS.pengembangan, progress: 0 },
  { id: "seed-task-3-2", parentId: "seed-task-3", position: 1, name: "Implementasi backend", durationDays: 10, priority: "HIGH", color: COLORS.pengembangan, progress: 0, optimisticDays: 8, pessimisticDays: 15 },
  { id: "seed-task-3-3", parentId: "seed-task-3", position: 2, name: "Implementasi frontend mobile", durationDays: 12, priority: "HIGH", color: COLORS.pengembangan, progress: 0 },

  { id: "seed-task-4", parentId: null, position: 3, name: "Pengujian", durationDays: 1, priority: "MEDIUM", color: COLORS.pengujian, progress: 0 },
  { id: "seed-task-4-1", parentId: "seed-task-4", position: 0, name: "Skenario uji", durationDays: 3, priority: "MEDIUM", color: COLORS.pengujian, progress: 0 },
  { id: "seed-task-4-2", parentId: "seed-task-4", position: 1, name: "Integrasi dan uji sistem", durationDays: 6, priority: "HIGH", color: COLORS.pengujian, progress: 0 },
  { id: "seed-task-4-3", parentId: "seed-task-4", position: 2, name: "Perbaikan bug", durationDays: 4, priority: "MEDIUM", color: COLORS.pengujian, progress: 0 },

  { id: "seed-task-5", parentId: null, position: 4, name: "Peluncuran", durationDays: 1, priority: "MEDIUM", color: COLORS.peluncuran, progress: 0 },
  { id: "seed-task-5-1", parentId: "seed-task-5", position: 0, name: "Persiapan rilis", durationDays: 2, priority: "MEDIUM", color: COLORS.peluncuran, progress: 0 },
  { id: "seed-task-5-2", parentId: "seed-task-5", position: 1, name: "Rilis dan serah terima", durationDays: 1, priority: "HIGH", color: COLORS.peluncuran, progress: 0 },
];

const RESOURCES = [
  { id: "seed-resource-andi", name: "Andi Pratama", email: "andi.pratama@example.com", role: "Project Manager", salary: 15_000_000 },
  { id: "seed-resource-budi", name: "Budi Santoso", email: "budi.santoso@example.com", role: "Backend Developer", salary: 12_000_000 },
  { id: "seed-resource-citra", name: "Citra Lestari", email: "citra.lestari@example.com", role: "UI/UX Designer", salary: 10_000_000 },
  { id: "seed-resource-dewi", name: "Dewi Anggraini", email: "dewi.anggraini@example.com", role: "QA Engineer", salary: 9_000_000 },
];

const ASSIGNMENTS = [
  { taskId: "seed-task-1-1", resourceId: "seed-resource-andi", allocationPercent: 100 },
  { taskId: "seed-task-1-2", resourceId: "seed-resource-andi", allocationPercent: 100 },
  { taskId: "seed-task-2-1", resourceId: "seed-resource-citra", allocationPercent: 100 },
  { taskId: "seed-task-2-2", resourceId: "seed-resource-citra", allocationPercent: 100 },
  { taskId: "seed-task-3-1", resourceId: "seed-resource-budi", allocationPercent: 100 },
  { taskId: "seed-task-3-2", resourceId: "seed-resource-budi", allocationPercent: 100 },
  { taskId: "seed-task-3-3", resourceId: "seed-resource-budi", allocationPercent: 50 },
  { taskId: "seed-task-3-3", resourceId: "seed-resource-citra", allocationPercent: 50 },
  { taskId: "seed-task-4-1", resourceId: "seed-resource-dewi", allocationPercent: 100 },
  { taskId: "seed-task-4-2", resourceId: "seed-resource-dewi", allocationPercent: 100 },
  { taskId: "seed-task-4-3", resourceId: "seed-resource-budi", allocationPercent: 100 },
  { taskId: "seed-task-5-1", resourceId: "seed-resource-andi", allocationPercent: 100 },
  { taskId: "seed-task-5-2", resourceId: "seed-resource-andi", allocationPercent: 100 },
];

const DEPENDENCIES = [
  { id: "seed-dep-1-1-1-2", predecessorId: "seed-task-1-1", successorId: "seed-task-1-2", type: "FS", lagDays: 0 },
  { id: "seed-dep-1-2-2-1", predecessorId: "seed-task-1-2", successorId: "seed-task-2-1", type: "SS", lagDays: 2 },
  { id: "seed-dep-2-1-2-2", predecessorId: "seed-task-2-1", successorId: "seed-task-2-2", type: "FS", lagDays: 0 },
  { id: "seed-dep-1-2-3-1", predecessorId: "seed-task-1-2", successorId: "seed-task-3-1", type: "FS", lagDays: 0 },
  { id: "seed-dep-3-1-3-2", predecessorId: "seed-task-3-1", successorId: "seed-task-3-2", type: "FS", lagDays: 0 },
  { id: "seed-dep-2-2-3-3", predecessorId: "seed-task-2-2", successorId: "seed-task-3-3", type: "FS", lagDays: 0 },
  { id: "seed-dep-3-2-3-3", predecessorId: "seed-task-3-2", successorId: "seed-task-3-3", type: "SS", lagDays: 3 },
  { id: "seed-dep-3-2-4-1", predecessorId: "seed-task-3-2", successorId: "seed-task-4-1", type: "SS", lagDays: 4 },
  { id: "seed-dep-3-2-4-2", predecessorId: "seed-task-3-2", successorId: "seed-task-4-2", type: "FS", lagDays: 0 },
  { id: "seed-dep-3-3-4-2", predecessorId: "seed-task-3-3", successorId: "seed-task-4-2", type: "FS", lagDays: 0 },
  { id: "seed-dep-4-2-4-3", predecessorId: "seed-task-4-2", successorId: "seed-task-4-3", type: "FS", lagDays: 0 },
  { id: "seed-dep-4-3-5-1", predecessorId: "seed-task-4-3", successorId: "seed-task-5-1", type: "FS", lagDays: 1 },
  { id: "seed-dep-5-1-5-2", predecessorId: "seed-task-5-1", successorId: "seed-task-5-2", type: "FS", lagDays: 0 },
];

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash("Demo12345", 10);

  const user = await prisma.user.upsert({
    where: { email: "demo@example.com" },
    update: { name: "Demo Pengguna" },
    create: {
      name: "Demo Pengguna",
      email: "demo@example.com",
      passwordHash,
    },
  });

  await prisma.project.upsert({
    where: { id: PROJECT_ID },
    update: {
      ownerId: user.id,
      name: "Pengembangan Aplikasi Mobile Toko Online",
      description: "Contoh proyek demo untuk aplikasi Gantt Chart.",
      startDate: PROJECT_START,
      weekendDays: "0,6",
    },
    create: {
      id: PROJECT_ID,
      ownerId: user.id,
      name: "Pengembangan Aplikasi Mobile Toko Online",
      description: "Contoh proyek demo untuk aplikasi Gantt Chart.",
      startDate: PROJECT_START,
      weekendDays: "0,6",
    },
  });

  for (const holiday of [
    { id: "seed-holiday-1", date: "2026-11-11", name: "Libur internal (contoh)" },
    { id: "seed-holiday-2", date: "2026-12-25", name: "Hari Raya Natal" },
  ]) {
    await prisma.holiday.upsert({
      where: { projectId_date: { projectId: PROJECT_ID, date: holiday.date } },
      update: { name: holiday.name },
      create: { id: holiday.id, projectId: PROJECT_ID, date: holiday.date, name: holiday.name },
    });
  }

  for (const resource of RESOURCES) {
    const data = {
      projectId: PROJECT_ID,
      name: resource.name,
      email: resource.email,
      role: resource.role,
      salary: resource.salary,
    };
    await prisma.resource.upsert({
      where: { id: resource.id },
      update: data,
      create: { id: resource.id, ...data },
    });
  }

  for (const task of TASKS) {
    const data = {
      projectId: PROJECT_ID,
      parentId: task.parentId,
      position: task.position,
      name: task.name,
      durationDays: task.durationDays,
      startDate: PROJECT_START,
      scheduledStart: PROJECT_START,
      scheduledEnd: PROJECT_START,
      priority: task.priority,
      color: task.color,
      progress: task.progress,
      optimisticDays: task.optimisticDays ?? null,
      pessimisticDays: task.pessimisticDays ?? null,
    };
    await prisma.task.upsert({
      where: { id: task.id },
      update: data,
      create: { id: task.id, ...data },
    });
  }

  for (const dependency of DEPENDENCIES) {
    await prisma.dependency.upsert({
      where: {
        predecessorId_successorId: {
          predecessorId: dependency.predecessorId,
          successorId: dependency.successorId,
        },
      },
      update: { type: dependency.type, lagDays: dependency.lagDays },
      create: {
        id: dependency.id,
        predecessorId: dependency.predecessorId,
        successorId: dependency.successorId,
        type: dependency.type,
        lagDays: dependency.lagDays,
      },
    });
  }

  for (const assignment of ASSIGNMENTS) {
    await prisma.assignment.upsert({
      where: {
        taskId_resourceId: {
          taskId: assignment.taskId,
          resourceId: assignment.resourceId,
        },
      },
      update: { allocationPercent: assignment.allocationPercent },
      create: {
        id: `seed-assignment-${assignment.taskId}-${assignment.resourceId}`,
        taskId: assignment.taskId,
        resourceId: assignment.resourceId,
        allocationPercent: assignment.allocationPercent,
      },
    });
  }

  const tasks = await recomputeProject(PROJECT_ID);
  console.log(`Seed selesai: ${tasks.length} tugas di proyek "${PROJECT_ID}".`);
}

await main();
await prisma.$disconnect();
