import { beforeEach, describe, expect, it } from "vitest";
import type { Task } from "@gantt/shared";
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
  const task = await createTask(session.token, project.id, {
    name: "Pekerjaan",
    startDate: "2026-10-23",
    durationDays: 3,
  });
  return { token: session.token, project, task };
}

function taskById(tasks: readonly Task[], id: string): Task {
  const found = tasks.find((candidate) => candidate.id === id);
  if (!found) throw new Error("Tugas tidak ditemukan");
  return found;
}

describe("hari libur", () => {
  it("menambah hari libur menggeser jadwal dan menghapusnya mengembalikan", async () => {
    const { token, project, task } = await setup();
    expect(task.scheduledEnd).toBe("2026-10-27");

    const added = await api()
      .post(`/api/projects/${project.id}/holidays`)
      .set(auth(token))
      .send({ date: "2026-10-26", name: "Libur internal" });
    expect(added.status).toBe(201);
    expect(taskById(added.body.tasks, task.id).scheduledEnd).toBe("2026-10-28");

    const snapshot = await api()
      .get(`/api/projects/${project.id}`)
      .set(auth(token));
    const holiday = snapshot.body.holidays[0];

    const removed = await api()
      .delete(`/api/holidays/${holiday.id}`)
      .set(auth(token));
    expect(removed.status).toBe(200);
    expect(taskById(removed.body.tasks, task.id).scheduledEnd).toBe("2026-10-27");
  });

  it("menolak hari libur ganda pada tanggal yang sama", async () => {
    const { token, project } = await setup();
    await api()
      .post(`/api/projects/${project.id}/holidays`)
      .set(auth(token))
      .send({ date: "2026-10-26", name: "Libur" });

    const duplicate = await api()
      .post(`/api/projects/${project.id}/holidays`)
      .set(auth(token))
      .send({ date: "2026-10-26", name: "Libur lagi" });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("DUPLICATE_HOLIDAY");
  });
});

describe("akhir pekan proyek", () => {
  it("mengubah akhir pekan menjadwal ulang tugas", async () => {
    const { token, project, task } = await setup();

    // Jumat dan Sabtu menjadi akhir pekan; hari kerja adalah Minggu s.d. Kamis.
    const response = await api()
      .put(`/api/projects/${project.id}/calendar`)
      .set(auth(token))
      .send({ weekendDays: [5, 6] });

    expect(response.status).toBe(200);
    const updated = taskById(response.body.tasks, task.id);
    expect(updated.scheduledStart).toBe("2026-10-25");
    expect(updated.scheduledEnd).toBe("2026-10-27");
  });

  it("menolak akhir pekan yang berisi tujuh hari", async () => {
    const { token, project } = await setup();
    const response = await api()
      .put(`/api/projects/${project.id}/calendar`)
      .set(auth(token))
      .send({ weekendDays: [0, 1, 2, 3, 4, 5, 6] });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
