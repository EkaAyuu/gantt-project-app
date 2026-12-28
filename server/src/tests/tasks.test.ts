import { beforeEach, describe, expect, it } from "vitest";
import type { Task } from "@gantt/shared";
import {
  api,
  auth,
  createProject,
  createTask,
  getSnapshot,
  registerUser,
  resetDatabase,
  taskById,
} from "./helpers.js";

beforeEach(resetDatabase);

async function setupProject() {
  const session = await registerUser();
  const project = await createProject(session.token);
  return { token: session.token, project };
}

function findTask(tasks: Task[], id: string): Task {
  return taskById(tasks, id);
}

describe("CRUD tugas", () => {
  it("tambah, ubah, dan hapus tugas berhasil", async () => {
    const { token, project } = await setupProject();

    const task = await createTask(token, project.id, {
      name: "Kickoff",
      durationDays: 3,
      startDate: "2026-10-23",
      priority: "HIGH",
      color: "#0F766E",
      progress: 40,
    });

    expect(task).toMatchObject({
      durationDays: 3,
      startDate: "2026-10-23",
      priority: "HIGH",
      color: "#0F766E",
      progress: 40,
      scheduledStart: "2026-10-23",
      scheduledEnd: "2026-10-27",
    });

    const patched = await api()
      .patch(`/api/tasks/${task.id}`)
      .set(auth(token))
      .send({ durationDays: 2, priority: "LOW" });
    expect(patched.status).toBe(200);
    const updated = findTask(patched.body.tasks, task.id);
    expect(updated.durationDays).toBe(2);
    expect(updated.priority).toBe("LOW");
    expect(updated.scheduledEnd).toBe("2026-10-26");

    const deleted = await api()
      .delete(`/api/tasks/${task.id}`)
      .set(auth(token));
    expect(deleted.status).toBe(200);
    expect(deleted.body.tasks).toEqual([]);
  });

  it("menolak durasi nol lewat validasi zod", async () => {
    const { token, project } = await setupProject();
    const response = await api()
      .post(`/api/projects/${project.id}/tasks`)
      .set(auth(token))
      .send({ name: "Salah", durationDays: 0, startDate: "2026-10-19" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("sub-tugas (parent-child)", () => {
  it("induk menghitung rentang, durasi, dan progres otomatis", async () => {
    const { token, project } = await setupProject();

    const parent = await createTask(token, project.id, {
      name: "Perencanaan",
      priority: "HIGH",
    });
    const kickoff = await createTask(token, project.id, {
      name: "Kickoff",
      parentId: parent.id,
      position: 0,
      startDate: "2026-10-19",
      durationDays: 3,
      progress: 100,
    });
    await createTask(token, project.id, {
      name: "Spesifikasi",
      parentId: parent.id,
      position: 1,
      startDate: "2026-10-22",
      durationDays: 1,
      progress: 0,
    });

    const snapshot = await getSnapshot(token, project.id);
    const parentTask = taskById(snapshot.tasks, parent.id);

    expect(kickoff.scheduledEnd).toBe("2026-10-21");
    expect(parentTask.scheduledStart).toBe("2026-10-19");
    expect(parentTask.scheduledEnd).toBe("2026-10-22");
    expect(parentTask.durationDays).toBe(4);
    expect(parentTask.progress).toBe(75);
  });

  it("tugas induk hanya boleh diubah nama, deskripsi, prioritas, dan warna", async () => {
    const { token, project } = await setupProject();
    const parent = await createTask(token, project.id, { name: "Induk" });
    await createTask(token, project.id, {
      name: "Anak",
      parentId: parent.id,
    });

    const rejected = await api()
      .patch(`/api/tasks/${parent.id}`)
      .set(auth(token))
      .send({ durationDays: 10 });
    expect(rejected.status).toBe(422);
    expect(rejected.body.error.code).toBe("SUMMARY_FIELDS_ONLY");

    const allowed = await api()
      .patch(`/api/tasks/${parent.id}`)
      .set(auth(token))
      .send({ name: "Induk Baru", priority: "LOW" });
    expect(allowed.status).toBe(200);
    expect(findTask(allowed.body.tasks, parent.id).name).toBe("Induk Baru");
  });

  it("menolak menambah anak pada tugas yang sudah punya alokasi", async () => {
    const { token, project } = await setupProject();
    const task = await createTask(token, project.id, { name: "Tugas" });
    const resourceResponse = await api()
      .post(`/api/projects/${project.id}/resources`)
      .set(auth(token))
      .send({
        name: "Andi",
        email: "andi@example.com",
        role: "PM",
        salary: 15000000,
      });
    await api()
      .post(`/api/tasks/${task.id}/assignments`)
      .set(auth(token))
      .send({ resourceId: resourceResponse.body.id, allocationPercent: 100 });

    const response = await api()
      .post(`/api/projects/${project.id}/tasks`)
      .set(auth(token))
      .send({
        name: "Anak",
        parentId: task.id,
        durationDays: 1,
        startDate: "2026-10-19",
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SUMMARY_HAS_LINKS");
  });

  it("memindah tugas ke induk lain dan ke akar", async () => {
    const { token, project } = await setupProject();
    const parentA = await createTask(token, project.id, {
      name: "Induk A",
      position: 0,
    });
    const parentB = await createTask(token, project.id, {
      name: "Induk B",
      position: 1,
    });
    const child = await createTask(token, project.id, {
      name: "Anak",
      parentId: parentA.id,
    });

    const moved = await api()
      .post(`/api/tasks/${child.id}/move`)
      .set(auth(token))
      .send({ parentId: parentB.id, position: 0 });
    expect(moved.status).toBe(200);
    expect(findTask(moved.body.tasks, child.id).parentId).toBe(parentB.id);

    const toRoot = await api()
      .post(`/api/tasks/${child.id}/move`)
      .set(auth(token))
      .send({ parentId: null, position: 0 });
    expect(toRoot.status).toBe(200);
    expect(findTask(toRoot.body.tasks, child.id).parentId).toBeNull();
  });
});

describe("dependensi dan penjadwalan", () => {
  it("FS lag 0 memakai vektor uji 6.11", async () => {
    const { token, project } = await setupProject();
    const predecessor = await createTask(token, project.id, {
      name: "A",
      startDate: "2026-10-23",
      durationDays: 3,
    });
    const successor = await createTask(token, project.id, { name: "B" });

    const response = await api()
      .post(`/api/tasks/${successor.id}/dependencies`)
      .set(auth(token))
      .send({ predecessorId: predecessor.id, type: "FS", lagDays: 0 });

    expect(response.status).toBe(201);
    expect(findTask(response.body.tasks, predecessor.id).scheduledEnd).toBe(
      "2026-10-27",
    );
    expect(findTask(response.body.tasks, successor.id).scheduledStart).toBe(
      "2026-10-28",
    );
  });

  it("SS lag 2 memakai vektor uji 6.11", async () => {
    const { token, project } = await setupProject();
    const predecessor = await createTask(token, project.id, {
      name: "A",
      startDate: "2026-10-23",
      durationDays: 3,
    });
    const successor = await createTask(token, project.id, { name: "B" });

    const response = await api()
      .post(`/api/tasks/${successor.id}/dependencies`)
      .set(auth(token))
      .send({ predecessorId: predecessor.id, type: "SS", lagDays: 2 });

    expect(response.status).toBe(201);
    expect(findTask(response.body.tasks, successor.id).scheduledStart).toBe(
      "2026-10-27",
    );
  });

  it("mengubah dan menghapus dependensi menjadwal ulang", async () => {
    const { token, project } = await setupProject();
    const a = await createTask(token, project.id, {
      name: "A",
      startDate: "2026-10-19",
      durationDays: 3,
    });
    const b = await createTask(token, project.id, {
      name: "B",
      startDate: "2026-10-19",
    });

    const created = await api()
      .post(`/api/tasks/${b.id}/dependencies`)
      .set(auth(token))
      .send({ predecessorId: a.id, type: "FS", lagDays: 0 });
    const snapshot = await getSnapshot(token, project.id);
    const dependency = snapshot.dependencies[0];
    expect(dependency).toBeDefined();
    if (!dependency) return;

    const patched = await api()
      .patch(`/api/dependencies/${dependency.id}`)
      .set(auth(token))
      .send({ lagDays: 2 });
    expect(patched.status).toBe(200);
    expect(findTask(patched.body.tasks, b.id).scheduledStart).toBe(
      "2026-10-26",
    );

    const deleted = await api()
      .delete(`/api/dependencies/${dependency.id}`)
      .set(auth(token));
    expect(deleted.status).toBe(200);
    expect(findTask(deleted.body.tasks, b.id).scheduledStart).toBe(
      "2026-10-19",
    );
    expect(created.status).toBe(201);
  });

  it("menolak dependensi yang membentuk siklus", async () => {
    const { token, project } = await setupProject();
    const a = await createTask(token, project.id, { name: "A" });
    const b = await createTask(token, project.id, { name: "B" });

    const first = await api()
      .post(`/api/tasks/${b.id}/dependencies`)
      .set(auth(token))
      .send({ predecessorId: a.id, type: "FS" });
    expect(first.status).toBe(201);

    const cycle = await api()
      .post(`/api/tasks/${a.id}/dependencies`)
      .set(auth(token))
      .send({ predecessorId: b.id, type: "FS" });
    expect(cycle.status).toBe(422);
    expect(cycle.body.error.code).toBe("CYCLE_DETECTED");
  });

  it("menolak dependensi duplikat dan dependensi pada tugas induk", async () => {
    const { token, project } = await setupProject();
    const parent = await createTask(token, project.id, { name: "Induk" });
    await createTask(token, project.id, {
      name: "Anak",
      parentId: parent.id,
    });
    const a = await createTask(token, project.id, { name: "A" });
    const b = await createTask(token, project.id, { name: "B" });

    const duplicateFirst = await api()
      .post(`/api/tasks/${b.id}/dependencies`)
      .set(auth(token))
      .send({ predecessorId: a.id, type: "FS" });
    expect(duplicateFirst.status).toBe(201);

    const duplicate = await api()
      .post(`/api/tasks/${b.id}/dependencies`)
      .set(auth(token))
      .send({ predecessorId: a.id, type: "SS" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("DUPLICATE_DEPENDENCY");

    const onSummary = await api()
      .post(`/api/tasks/${parent.id}/dependencies`)
      .set(auth(token))
      .send({ predecessorId: a.id, type: "FS" });
    expect(onSummary.status).toBe(422);
    expect(onSummary.body.error.code).toBe("DEPENDENCY_ON_SUMMARY");
  });
});
