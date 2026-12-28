import type {
  Assignment,
  Dependency,
  Holiday,
  Project,
  Resource,
  Task,
} from "@prisma/client";
import { prisma } from "../db.js";
import { ApiError } from "../middleware/error.js";

function notFound(entity: string): ApiError {
  return new ApiError(404, "NOT_FOUND", `${entity} tidak ditemukan`);
}

/** Proyek milik pengguna; data pengguna lain diperlakukan sebagai tidak ada. */
export async function getOwnedProject(
  projectId: string,
  userId: string,
): Promise<Project> {
  const project = await prisma.project.findFirst({
    where: { id: projectId, ownerId: userId },
  });
  if (!project) throw notFound("Proyek");
  return project;
}

export async function getOwnedTask(
  taskId: string,
  userId: string,
): Promise<Task & { project: Project }> {
  const task = await prisma.task.findFirst({
    where: { id: taskId, project: { ownerId: userId } },
    include: { project: true },
  });
  if (!task) throw notFound("Tugas");
  return task;
}

export async function getOwnedDependency(
  dependencyId: string,
  userId: string,
): Promise<Dependency & { predecessor: { project: Project } }> {
  const dependency = await prisma.dependency.findFirst({
    where: { id: dependencyId, predecessor: { project: { ownerId: userId } } },
    include: { predecessor: { include: { project: true } } },
  });
  if (!dependency) throw notFound("Dependensi");
  return dependency;
}

export async function getOwnedResource(
  resourceId: string,
  userId: string,
): Promise<Resource & { project: Project }> {
  const resource = await prisma.resource.findFirst({
    where: { id: resourceId, project: { ownerId: userId } },
    include: { project: true },
  });
  if (!resource) throw notFound("Anggota tim");
  return resource;
}

export async function getOwnedAssignment(
  assignmentId: string,
  userId: string,
): Promise<Assignment & { task: { project: Project } }> {
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, task: { project: { ownerId: userId } } },
    include: { task: { include: { project: true } } },
  });
  if (!assignment) throw notFound("Alokasi");
  return assignment;
}

export async function getOwnedHoliday(
  holidayId: string,
  userId: string,
): Promise<Holiday & { project: Project }> {
  const holiday = await prisma.holiday.findFirst({
    where: { id: holidayId, project: { ownerId: userId } },
    include: { project: true },
  });
  if (!holiday) throw notFound("Hari libur");
  return holiday;
}
