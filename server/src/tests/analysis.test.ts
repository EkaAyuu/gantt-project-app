import { beforeEach, describe, expect, it } from "vitest";
import type { AnalysisResponse, Task } from "@gantt/shared";
import {
  api,
  auth,
  createProject,
  createTask,
  registerUser,
  resetDatabase,
} from "./helpers.js";

beforeEach(resetDatabase);

function nameById(tasks: readonly Task[]): Map<string, string> {
  return new Map(tasks.map((task) => [task.id, task.name]));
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

async function setupVectorProject() {
  const session = await registerUser();
  const token = session.token;
  const project = await createProject(token);

  const a = await createTask(token, project.id, { name: "A", durationDays: 3 });
  const b = await createTask(token, project.id, { name: "B", durationDays: 2 });
  const c = await createTask(token, project.id, { name: "C", durationDays: 5 });
  const d = await createTask(token, project.id, { name: "D", durationDays: 1 });

  for (const [successor, predecessor] of [
    [b, a],
    [c, a],
    [d, b],
    [d, c],
  ] as const) {
    const response = await api()
      .post(`/api/tasks/${successor.id}/dependencies`)
      .set(auth(token))
      .send({ predecessorId: predecessor.id, type: "FS", lagDays: 0 });
    expect(response.status).toBe(201);
  }

  return { token, project, tasks: { a, b, c, d } };
}

describe("GET /api/projects/:id/analysis", () => {
  it("menghasilkan CPM sesuai vektor uji 6.11", async () => {
    const { token, project, tasks } = await setupVectorProject();
    const analysis = await getAnalysis(token, project.id);

    expect(analysis.summary).toMatchObject({
      startDate: "2026-10-19",
      endDate: "2026-10-29",
      totalWorkingDays: 9,
      totalCost: 0,
      criticalTaskCount: 3,
    });

    const snapshot = await api()
      .get(`/api/projects/${project.id}`)
      .set(auth(token));
    const names = nameById(snapshot.body.tasks as Task[]);
    expect(analysis.criticalPath.map((id) => names.get(id))).toEqual([
      "A",
      "C",
      "D",
    ]);

    const byName = new Map(analysis.tasks.map((task) => [task.name, task]));
    expect(byName.get("A")).toMatchObject({ es: 0, ef: 2, isCritical: true });
    expect(byName.get("B")).toMatchObject({
      es: 3,
      ef: 4,
      totalFloat: 3,
      isCritical: false,
    });
    expect(byName.get("D")).toMatchObject({ es: 8, ef: 8, isCritical: true });
    expect(byName.get("D")?.pertColumn).toBe(2);
    expect(tasks.d.id).toBeTruthy();
  });

  it("menghitung PERT bila estimasi optimistis/pesimistis diisi", async () => {
    const { token, project, tasks } = await setupVectorProject();

    const estimates: Array<[Task, number, number]> = [
      [tasks.a, 2, 4],
      [tasks.b, 1, 3],
      [tasks.c, 3, 9],
      [tasks.d, 1, 1],
    ];
    for (const [task, optimisticDays, pessimisticDays] of estimates) {
      const response = await api()
        .patch(`/api/tasks/${task.id}`)
        .set(auth(token))
        .send({ optimisticDays, pessimisticDays });
      expect(response.status).toBe(200);
    }

    const analysis = await getAnalysis(token, project.id);
    const byName = new Map(analysis.tasks.map((task) => [task.name, task]));

    expect(byName.get("A")?.expectedDays).toBeCloseTo(3, 10);
    expect(byName.get("B")?.expectedDays).toBeCloseTo(2, 10);
    expect(byName.get("C")?.variance).toBeCloseTo(1, 10);

    // Jalur kritis A, C, D: te = 3 + 32/6 + 1, variansi = 1/9 + 1 + 0.
    expect(analysis.pert.expectedDuration).toBeCloseTo(3 + 32 / 6 + 1, 10);
    expect(analysis.pert.totalVariance).toBeCloseTo(1 / 9 + 1, 10);
    expect(analysis.pert.standardDeviation).toBeCloseTo(
      Math.sqrt(1 / 9 + 1),
      10,
    );
  });

  it("mengembalikan pert kosong bila estimasi belum lengkap", async () => {
    const { token, project } = await setupVectorProject();
    const analysis = await getAnalysis(token, project.id);
    expect(analysis.pert).toEqual({
      expectedDuration: null,
      totalVariance: null,
      standardDeviation: null,
    });
  });
});
