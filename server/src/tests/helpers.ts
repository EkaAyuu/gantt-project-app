import { randomUUID } from "node:crypto";
import type { Express } from "express";
import request from "supertest";
import type {
  AuthResponse,
  Project,
  ProjectSnapshot,
  Task,
} from "@gantt/shared";
import { createApp } from "../app.js";
import { prisma } from "../db.js";

export const app: Express = createApp();
export const api = () => request(app);

export function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

export async function resetDatabase(): Promise<void> {
  await prisma.assignment.deleteMany();
  await prisma.dependency.deleteMany();
  await prisma.task.deleteMany();
  await prisma.holiday.deleteMany();
  await prisma.resource.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
}

export async function registerUser(
  email: string = `user-${randomUUID()}@example.com`,
  password = "Rahasia123",
): Promise<AuthResponse> {
  const response = await api()
    .post("/api/auth/register")
    .send({ name: "Pengguna Uji", email, password });

  if (response.status !== 201) {
    throw new Error(
      `Registrasi gagal (${response.status}): ${JSON.stringify(response.body)}`,
    );
  }
  return response.body as AuthResponse;
}

export async function createProject(
  token: string,
  overrides: Record<string, unknown> = {},
): Promise<Project> {
  const response = await api()
    .post("/api/projects")
    .set(auth(token))
    .send({ name: "Proyek Uji", startDate: "2026-10-19", ...overrides });

  if (response.status !== 201) {
    throw new Error(
      `Pembuatan proyek gagal (${response.status}): ${JSON.stringify(response.body)}`,
    );
  }
  return response.body as Project;
}

export async function createTask(
  token: string,
  projectId: string,
  body: Record<string, unknown>,
): Promise<Task> {
  const response = await api()
    .post(`/api/projects/${projectId}/tasks`)
    .set(auth(token))
    .send({ startDate: "2026-10-19", durationDays: 1, ...body });

  if (response.status !== 201) {
    throw new Error(
      `Pembuatan tugas gagal (${response.status}): ${JSON.stringify(response.body)}`,
    );
  }

  const tasks = response.body.tasks as Task[];
  const task = tasks.find((candidate) => candidate.name === body.name);
  if (!task) {
    throw new Error("Tugas yang baru dibuat tidak ditemukan pada respons");
  }
  return task;
}

export async function getSnapshot(
  token: string,
  projectId: string,
): Promise<ProjectSnapshot> {
  const response = await api()
    .get(`/api/projects/${projectId}`)
    .set(auth(token));

  if (response.status !== 200) {
    throw new Error(
      `Pengambilan snapshot gagal (${response.status}): ${JSON.stringify(response.body)}`,
    );
  }
  return response.body as ProjectSnapshot;
}

export function taskById(tasks: readonly Task[], id: string): Task {
  const task = tasks.find((candidate) => candidate.id === id);
  if (!task) throw new Error(`Tugas ${id} tidak ditemukan`);
  return task;
}
