import { beforeEach, describe, expect, it } from "vitest";
import type { AnalysisResponse, Resource } from "@gantt/shared";
import {
  api,
  auth,
  createProject,
  createTask,
  registerUser,
  resetDatabase,
} from "./helpers.js";

beforeEach(resetDatabase);

async function setup() {
  const session = await registerUser();
  const project = await createProject(session.token);
  return { token: session.token, project };
}

async function createResource(
  token: string,
  projectId: string,
  overrides: Record<string, unknown> = {},
): Promise<Resource> {
  const response = await api()
    .post(`/api/projects/${projectId}/resources`)
    .set(auth(token))
    .send({
      name: "Andi Pratama",
      email: "andi@example.com",
      role: "Project Manager",
      salary: 22000000,
      ...overrides,
    });
  if (response.status !== 201) {
    throw new Error(`Resource gagal dibuat: ${JSON.stringify(response.body)}`);
  }
  return response.body as Resource;
}

async function getAnalysis(
  token: string,
  projectId: string,
): Promise<AnalysisResponse> {
  const response = await api()
    .get(`/api/projects/${projectId}/analysis`)
    .set(auth(token));
  if (response.status !== 200) {
    throw new Error(`Analisis gagal: ${JSON.stringify(response.body)}`);
  }
  return response.body as AnalysisResponse;
}

describe("anggota tim dan alokasi", () => {
  it("menambah anggota tim, mengalokasikan, dan menghitung biaya", async () => {
    const { token, project } = await setup();
    const task = await createTask(token, project.id, {
      name: "Pekerjaan",
      startDate: "2026-10-19",
      durationDays: 3,
    });
    const resource = await createResource(token, project.id);

    const assignment = await api()
      .post(`/api/tasks/${task.id}/assignments`)
      .set(auth(token))
      .send({ resourceId: resource.id, allocationPercent: 50 });

    expect(assignment.status).toBe(201);
    expect(assignment.body).toMatchObject({
      taskId: task.id,
      resourceId: resource.id,
      allocationPercent: 50,
    });

    // Tarif harian 22.000.000 / 22 = 1.000.000; 3 hari x 50% = 1.500.000.
    const analysis = await getAnalysis(token, project.id);
    expect(analysis.summary.totalCost).toBe(1500000);
    expect(analysis.resources[0]?.totalCost).toBe(1500000);
  });

  it("menolak alokasi ganda dan alokasi pada tugas induk", async () => {
    const { token, project } = await setup();
    const task = await createTask(token, project.id, { name: "Tugas" });
    const resource = await createResource(token, project.id);

    const first = await api()
      .post(`/api/tasks/${task.id}/assignments`)
      .set(auth(token))
      .send({ resourceId: resource.id });
    expect(first.status).toBe(201);

    const duplicate = await api()
      .post(`/api/tasks/${task.id}/assignments`)
      .set(auth(token))
      .send({ resourceId: resource.id });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("DUPLICATE_ASSIGNMENT");

    const parent = await createTask(token, project.id, { name: "Induk" });
    await createTask(token, project.id, {
      name: "Anak",
      parentId: parent.id,
    });
    const onSummary = await api()
      .post(`/api/tasks/${parent.id}/assignments`)
      .set(auth(token))
      .send({ resourceId: resource.id });
    expect(onSummary.status).toBe(422);
    expect(onSummary.body.error.code).toBe("ASSIGNMENT_ON_SUMMARY");
  });

  it("mengubah dan menghapus alokasi", async () => {
    const { token, project } = await setup();
    const task = await createTask(token, project.id, {
      name: "Tugas",
      startDate: "2026-10-19",
      durationDays: 3,
    });
    const resource = await createResource(token, project.id);

    const created = await api()
      .post(`/api/tasks/${task.id}/assignments`)
      .set(auth(token))
      .send({ resourceId: resource.id, allocationPercent: 100 });

    const patched = await api()
      .patch(`/api/assignments/${created.body.id}`)
      .set(auth(token))
      .send({ allocationPercent: 25 });
    expect(patched.status).toBe(200);
    expect(patched.body.allocationPercent).toBe(25);

    const analysis = await getAnalysis(token, project.id);
    expect(analysis.summary.totalCost).toBe(750000);

    const deleted = await api()
      .delete(`/api/assignments/${created.body.id}`)
      .set(auth(token));
    expect(deleted.status).toBe(204);

    const after = await getAnalysis(token, project.id);
    expect(after.summary.totalCost).toBe(0);
  });
});

describe("peringatan over-alokasi", () => {
  it("menandai hari ketika total alokasi melebihi 100%", async () => {
    const { token, project } = await setup();
    const first = await createTask(token, project.id, {
      name: "Tugas 1",
      startDate: "2026-10-19",
      durationDays: 2,
    });
    const second = await createTask(token, project.id, {
      name: "Tugas 2",
      startDate: "2026-10-19",
      durationDays: 2,
    });
    const resource = await createResource(token, project.id);

    for (const task of [first, second]) {
      await api()
        .post(`/api/tasks/${task.id}/assignments`)
        .set(auth(token))
        .send({ resourceId: resource.id, allocationPercent: 60 });
    }

    const analysis = await getAnalysis(token, project.id);
    expect(analysis.overAllocation.length).toBeGreaterThan(0);
    expect(analysis.overAllocation[0]).toMatchObject({
      resourceId: resource.id,
      totalPercent: 120,
    });
    expect(analysis.resources[0]?.overAllocation.length).toBeGreaterThan(0);
  });

  it("tidak memperingatkan total 100%", async () => {
    const { token, project } = await setup();
    const task = await createTask(token, project.id, {
      name: "Tugas",
      startDate: "2026-10-19",
      durationDays: 2,
    });
    const resource = await createResource(token, project.id);
    await api()
      .post(`/api/tasks/${task.id}/assignments`)
      .set(auth(token))
      .send({ resourceId: resource.id, allocationPercent: 100 });

    const analysis = await getAnalysis(token, project.id);
    expect(analysis.overAllocation).toEqual([]);
  });
});
