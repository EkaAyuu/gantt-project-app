import type {
  Assignment as AssignmentRecord,
  Dependency as DependencyRecord,
  Holiday as HolidayRecord,
  Project as ProjectRecord,
  Resource as ResourceRecord,
  Task as TaskRecord,
  User as UserRecord,
} from "@prisma/client";
import {
  dependencyTypeSchema,
  prioritySchema,
  type Assignment as AssignmentDto,
  type Dependency as DependencyDto,
  type Holiday as HolidayDto,
  type Project as ProjectDto,
  type ProjectSnapshot,
  type Resource as ResourceDto,
  type Task as TaskDto,
  type User as UserDto,
} from "@gantt/shared";
import { prisma } from "../db.js";

export function toUserDto(
  user: Pick<UserRecord, "id" | "name" | "email" | "createdAt">,
): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toProjectDto(project: ProjectRecord): ProjectDto {
  return {
    id: project.id,
    ownerId: project.ownerId,
    name: project.name,
    description: project.description,
    startDate: project.startDate,
    weekendDays: project.weekendDays,
    createdAt: project.createdAt.toISOString(),
  };
}

export function toTaskDto(task: TaskRecord): TaskDto {
  return {
    id: task.id,
    projectId: task.projectId,
    parentId: task.parentId,
    position: task.position,
    name: task.name,
    description: task.description,
    durationDays: task.durationDays,
    startDate: task.startDate,
    scheduledStart: task.scheduledStart,
    scheduledEnd: task.scheduledEnd,
    priority: prioritySchema.parse(task.priority),
    color: task.color,
    progress: task.progress,
    optimisticDays: task.optimisticDays,
    pessimisticDays: task.pessimisticDays,
  };
}

export function toDependencyDto(dependency: DependencyRecord): DependencyDto {
  return {
    id: dependency.id,
    predecessorId: dependency.predecessorId,
    successorId: dependency.successorId,
    type: dependencyTypeSchema.parse(dependency.type),
    lagDays: dependency.lagDays,
  };
}

export function toResourceDto(resource: ResourceRecord): ResourceDto {
  return {
    id: resource.id,
    projectId: resource.projectId,
    name: resource.name,
    email: resource.email,
    role: resource.role,
    salary: resource.salary,
  };
}

export function toAssignmentDto(assignment: AssignmentRecord): AssignmentDto {
  return {
    id: assignment.id,
    taskId: assignment.taskId,
    resourceId: assignment.resourceId,
    allocationPercent: assignment.allocationPercent,
  };
}

export function toHolidayDto(holiday: HolidayRecord): HolidayDto {
  return {
    id: holiday.id,
    projectId: holiday.projectId,
    date: holiday.date,
    name: holiday.name,
  };
}

/** Seluruh tugas proyek dalam urutan yang stabil. */
export async function listProjectTasks(projectId: string): Promise<TaskDto[]> {
  const tasks = await prisma.task.findMany({
    where: { projectId },
    orderBy: [{ position: "asc" }, { name: "asc" }],
  });
  return tasks.map(toTaskDto);
}

/** Snapshot lengkap proyek: proyek, tugas, dependensi, resource, assignment, libur. */
export async function buildProjectSnapshot(
  project: ProjectRecord,
): Promise<ProjectSnapshot> {
  const [tasks, dependencies, resources, assignments, holidays] = await Promise.all([
    prisma.task.findMany({
      where: { projectId: project.id },
      orderBy: [{ position: "asc" }, { name: "asc" }],
    }),
    prisma.dependency.findMany({
      where: { predecessor: { projectId: project.id } },
      orderBy: { id: "asc" },
    }),
    prisma.resource.findMany({
      where: { projectId: project.id },
      orderBy: { name: "asc" },
    }),
    prisma.assignment.findMany({
      where: { task: { projectId: project.id } },
      orderBy: { id: "asc" },
    }),
    prisma.holiday.findMany({
      where: { projectId: project.id },
      orderBy: { date: "asc" },
    }),
  ]);

  return {
    project: toProjectDto(project),
    tasks: tasks.map(toTaskDto),
    dependencies: dependencies.map(toDependencyDto),
    resources: resources.map(toResourceDto),
    assignments: assignments.map(toAssignmentDto),
    holidays: holidays.map(toHolidayDto),
  };
}
