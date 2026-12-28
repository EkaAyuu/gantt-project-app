import { beforeEach, describe, expect, it } from "vitest";
import {
  api,
  auth,
  createProject,
  createTask,
  registerUser,
  resetDatabase,
} from "./helpers.js";

beforeEach(resetDatabase);

async function setupTwoUsers() {
  const owner = await registerUser("owner@example.com");
  const stranger = await registerUser("stranger@example.com");
  const project = await createProject(owner.token);
  const task = await createTask(owner.token, project.id, { name: "Tugas" });
  return { owner, stranger, project, task };
}

describe("akses lintas pengguna", () => {
  it("pengguna lain mendapat 404 untuk detail, ubah, dan hapus proyek", async () => {
    const { stranger, project } = await setupTwoUsers();

    const detail = await api()
      .get(`/api/projects/${project.id}`)
      .set(auth(stranger.token));
    expect(detail.status).toBe(404);
    expect(detail.body.error.code).toBe("NOT_FOUND");

    const patch = await api()
      .patch(`/api/projects/${project.id}`)
      .set(auth(stranger.token))
      .send({ name: "Diambil alih" });
    expect(patch.status).toBe(404);

    const remove = await api()
      .delete(`/api/projects/${project.id}`)
      .set(auth(stranger.token));
    expect(remove.status).toBe(404);

    const analysis = await api()
      .get(`/api/projects/${project.id}/analysis`)
      .set(auth(stranger.token));
    expect(analysis.status).toBe(404);
  });

  it("pengguna lain tidak bisa membaca atau mengubah data proyek", async () => {
    const { owner, stranger, project, task } = await setupTwoUsers();

    const checks = [
      api().post(`/api/projects/${project.id}/tasks`).set(auth(stranger.token)).send({
        name: "Penyusup",
        durationDays: 1,
        startDate: "2026-10-19",
      }),
      api().patch(`/api/tasks/${task.id}`).set(auth(stranger.token)).send({
        name: "Diubah",
      }),
      api().delete(`/api/tasks/${task.id}`).set(auth(stranger.token)),
      api()
        .post(`/api/tasks/${task.id}/dependencies`)
        .set(auth(stranger.token))
        .send({ predecessorId: task.id }),
      api().get(`/api/projects/${project.id}/resources`).set(auth(stranger.token)),
      api()
        .post(`/api/projects/${project.id}/resources`)
        .set(auth(stranger.token))
        .send({ name: "X", email: "x@example.com", role: "R", salary: 1 }),
      api()
        .put(`/api/projects/${project.id}/calendar`)
        .set(auth(stranger.token))
        .send({ weekendDays: [0] }),
      api()
        .post(`/api/projects/${project.id}/holidays`)
        .set(auth(stranger.token))
        .send({ date: "2026-10-26", name: "Libur" }),
    ];

    for (const response of await Promise.all(checks)) {
      expect(response.status).toBe(404);
    }

    const snapshot = await api()
      .get(`/api/projects/${project.id}`)
      .set(auth(owner.token));
    expect(snapshot.status).toBe(200);
    expect(snapshot.body.tasks).toHaveLength(1);
    expect(snapshot.body.tasks[0].name).toBe("Tugas");
  });

  it("daftar proyek hanya berisi milik pengguna sendiri", async () => {
    const { stranger } = await setupTwoUsers();
    const response = await api()
      .get("/api/projects")
      .set(auth(stranger.token));
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("alokasi milik pengguna lain tidak dapat diubah atau dihapus", async () => {
    const { owner, stranger, project, task } = await setupTwoUsers();
    const resource = await api()
      .post(`/api/projects/${project.id}/resources`)
      .set(auth(owner.token))
      .send({
        name: "Andi",
        email: "andi@example.com",
        role: "PM",
        salary: 15000000,
      });
    const assignment = await api()
      .post(`/api/tasks/${task.id}/assignments`)
      .set(auth(owner.token))
      .send({ resourceId: resource.body.id });

    const patch = await api()
      .patch(`/api/assignments/${assignment.body.id}`)
      .set(auth(stranger.token))
      .send({ allocationPercent: 10 });
    expect(patch.status).toBe(404);

    const remove = await api()
      .delete(`/api/assignments/${assignment.body.id}`)
      .set(auth(stranger.token));
    expect(remove.status).toBe(404);

    const assignments = await api()
      .get(`/api/projects/${project.id}`)
      .set(auth(owner.token));
    expect(assignments.body.assignments).toHaveLength(1);
  });
});
