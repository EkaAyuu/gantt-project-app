import { Router } from "express";
import {
  MAX_TASK_DEPTH,
  taskCreateSchema,
  taskMoveSchema,
  taskUpdateSchema,
  dependencyCreateSchema,
  type DependencyCreateInput,
  type TaskCreateInput,
  type TaskMoveInput,
  type TaskUpdateInput,
} from "@gantt/shared";
import { prisma } from "../db.js";
import { authenticate, requireUserId } from "../middleware/auth.js";
import {
  ApiError,
  isUniqueConstraintError,
} from "../middleware/error.js";
import { requireParam, validateBody } from "../middleware/validate.js";
import { getOwnedProject, getOwnedTask } from "../services/access.js";
import { recomputeProject } from "../services/recompute.js";

export const tasksRouter = Router();

tasksRouter.use(authenticate);

async function depthOfTask(task: {
  id: string;
  parentId: string | null;
}): Promise<number> {
  let depth = 0;
  let parentId = task.parentId;
  const seen = new Set<string>([task.id]);

  while (parentId !== null) {
    if (seen.has(parentId)) {
      throw new ApiError(422, "INVALID_HIERARCHY", "Hierarki tugas tidak valid");
    }
    seen.add(parentId);
    const parent = await prisma.task.findUnique({
      where: { id: parentId },
      select: { parentId: true },
    });
    if (!parent) break;
    depth += 1;
    parentId = parent.parentId;
  }

  return depth;
}

/** Tugas induk tidak boleh punya dependensi/alokasi, dan kedalaman dibatasi. */
async function ensureParentAllowed(
  projectId: string,
  parentId: string,
  movingTaskId?: string,
): Promise<void> {
  const parent = await prisma.task.findFirst({
    where: { id: parentId, projectId },
  });
  if (!parent) {
    throw new ApiError(
      422,
      "PARENT_NOT_FOUND",
      "Tugas induk tidak ditemukan pada proyek ini",
    );
  }
  if (movingTaskId && parentId === movingTaskId) {
    throw new ApiError(
      422,
      "INVALID_PARENT",
      "Tugas tidak boleh menjadi induk dirinya sendiri",
    );
  }

  const parentDepth = await depthOfTask(parent);
  if (parentDepth >= MAX_TASK_DEPTH - 1) {
    throw new ApiError(
      422,
      "TASK_DEPTH_EXCEEDED",
      `Kedalaman tugas maksimal ${MAX_TASK_DEPTH} level`,
    );
  }

  const [dependencyCount, assignmentCount] = await Promise.all([
    prisma.dependency.count({
      where: { OR: [{ predecessorId: parentId }, { successorId: parentId }] },
    }),
    prisma.assignment.count({ where: { taskId: parentId } }),
  ]);
  if (dependencyCount > 0 || assignmentCount > 0) {
    throw new ApiError(
      409,
      "SUMMARY_HAS_LINKS",
      "Tugas yang sudah punya dependensi atau alokasi tidak bisa dijadikan tugas induk",
    );
  }
}

async function assertNotDescendant(
  taskId: string,
  candidateParentId: string,
): Promise<void> {
  let current: string | null = candidateParentId;
  const seen = new Set<string>();

  while (current !== null) {
    if (current === taskId) {
      throw new ApiError(
        422,
        "INVALID_PARENT",
        "Tugas tidak boleh dipindah ke bawah turunannya sendiri",
      );
    }
    if (seen.has(current)) return;
    seen.add(current);
    const node: { parentId: string | null } | null =
      await prisma.task.findUnique({
        where: { id: current },
        select: { parentId: true },
      });
    current = node?.parentId ?? null;
  }
}

async function subtreeHeight(taskId: string): Promise<number> {
  const children = await prisma.task.findMany({
    where: { parentId: taskId },
    select: { id: true },
  });

  let height = 0;
  for (const child of children) {
    height = Math.max(height, 1 + (await subtreeHeight(child.id)));
  }
  return height;
}

async function nextPosition(
  projectId: string,
  parentId: string | null,
): Promise<number> {
  const last = await prisma.task.findFirst({
    where: { projectId, parentId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  return last ? last.position + 1 : 0;
}

tasksRouter.post(
  "/projects/:id/tasks",
  validateBody(taskCreateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const project = await getOwnedProject(requireParam(req, "id"), userId);
    const input = req.body as TaskCreateInput;
    const parentId = input.parentId ?? null;

    if (parentId !== null) {
      await ensureParentAllowed(project.id, parentId);
    }

    const position = input.position ?? (await nextPosition(project.id, parentId));

    const task = await prisma.$transaction(async (tx) => {
      if (input.position !== undefined) {
        await tx.task.updateMany({
          where: {
            projectId: project.id,
            parentId,
            position: { gte: position },
          },
          data: { position: { increment: 1 } },
        });
      }

      return tx.task.create({
        data: {
          projectId: project.id,
          parentId,
          position,
          name: input.name,
          description: input.description ?? null,
          durationDays: input.durationDays,
          startDate: input.startDate,
          // Nilai sementara; dihitung ulang oleh mesin penjadwalan di bawah.
          scheduledStart: input.startDate,
          scheduledEnd: input.startDate,
          priority: input.priority,
          color: input.color,
          progress: input.progress,
          optimisticDays: input.optimisticDays ?? null,
          pessimisticDays: input.pessimisticDays ?? null,
        },
      });
    });

    const tasks = await recomputeProject(task.projectId);
    res.status(201).json({ tasks });
  },
);

tasksRouter.patch(
  "/tasks/:id",
  validateBody(taskUpdateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const task = await getOwnedTask(requireParam(req, "id"), userId);
    const project = task.project;
    const input = req.body as TaskUpdateInput;

    const childCount = await prisma.task.count({ where: { parentId: task.id } });
    if (childCount > 0) {
      const readOnlyFields = [
        "durationDays",
        "startDate",
        "progress",
        "optimisticDays",
        "pessimisticDays",
      ] as const;
      const rejected = readOnlyFields.filter((key) => input[key] !== undefined);
      if (rejected.length > 0) {
        throw new ApiError(
          422,
          "SUMMARY_FIELDS_ONLY",
          "Tugas induk hanya boleh diubah nama, deskripsi, prioritas, dan warna",
        );
      }
    }

    await prisma.task.update({
      where: { id: task.id },
      data: {
        name: input.name,
        description: input.description,
        durationDays: input.durationDays,
        startDate: input.startDate,
        priority: input.priority,
        color: input.color,
        progress: input.progress,
        optimisticDays: input.optimisticDays,
        pessimisticDays: input.pessimisticDays,
      },
    });

    const tasks = await recomputeProject(project.id);
    res.json({ tasks });
  },
);

tasksRouter.delete("/tasks/:id", async (req, res) => {
  const userId = requireUserId(req);
  const task = await getOwnedTask(requireParam(req, "id"), userId);
  const project = task.project;

  // Anak, dependensi, dan assignment ikut terhapus lewat cascade.
  await prisma.task.delete({ where: { id: task.id } });
  const tasks = await recomputeProject(project.id);
  res.json({ tasks });
});

tasksRouter.post(
  "/tasks/:id/move",
  validateBody(taskMoveSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const task = await getOwnedTask(requireParam(req, "id"), userId);
    const project = task.project;
    const input = req.body as TaskMoveInput;
    const targetParentId =
      input.parentId === undefined ? task.parentId : input.parentId;

    if (targetParentId !== null) {
      await ensureParentAllowed(project.id, targetParentId, task.id);
      await assertNotDescendant(task.id, targetParentId);

      const parent = await prisma.task.findFirst({
        where: { id: targetParentId, projectId: project.id },
      });
      if (!parent) {
        throw new ApiError(
          422,
          "PARENT_NOT_FOUND",
          "Tugas induk tidak ditemukan pada proyek ini",
        );
      }
      const parentDepth = await depthOfTask(parent);
      const height = await subtreeHeight(task.id);
      if (parentDepth + 1 + height >= MAX_TASK_DEPTH) {
        throw new ApiError(
          422,
          "TASK_DEPTH_EXCEEDED",
          `Kedalaman tugas maksimal ${MAX_TASK_DEPTH} level`,
        );
      }
    }

    const siblings = await prisma.task.findMany({
      where: {
        projectId: project.id,
        parentId: targetParentId,
        id: { not: task.id },
      },
      orderBy: [{ position: "asc" }, { name: "asc" }],
      select: { id: true },
    });

    const insertAt = Math.max(
      0,
      Math.min(
        input.position ?? siblings.length,
        siblings.length,
      ),
    );
    const orderedIds = siblings.map((sibling) => sibling.id);
    orderedIds.splice(insertAt, 0, task.id);

    await prisma.$transaction([
      prisma.task.update({
        where: { id: task.id },
        data: { parentId: targetParentId },
      }),
      ...orderedIds.map((id, index) =>
        prisma.task.update({ where: { id }, data: { position: index } }),
      ),
    ]);

    const tasks = await recomputeProject(project.id);
    res.json({ tasks });
  },
);

async function createsCycle(
  projectId: string,
  predecessorId: string,
  successorId: string,
): Promise<boolean> {
  const dependencies = await prisma.dependency.findMany({
    where: { predecessor: { projectId } },
    select: { predecessorId: true, successorId: true },
  });

  const adjacency = new Map<string, string[]>();
  for (const dependency of dependencies) {
    const next = adjacency.get(dependency.predecessorId) ?? [];
    next.push(dependency.successorId);
    adjacency.set(dependency.predecessorId, next);
  }

  // Edge baru predecessor → successor membentuk siklus bila successor
  // sudah dapat mencapai predecessor.
  const stack = [successorId];
  const visited = new Set<string>();

  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) break;
    if (current === predecessorId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const next of adjacency.get(current) ?? []) stack.push(next);
  }

  return false;
}

tasksRouter.post(
  "/tasks/:id/dependencies",
  validateBody(dependencyCreateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const task = await getOwnedTask(requireParam(req, "id"), userId);
    const project = task.project;
    const input = req.body as DependencyCreateInput;

    if (input.predecessorId === task.id) {
      throw new ApiError(
        422,
        "SELF_DEPENDENCY",
        "Tugas tidak boleh bergantung pada dirinya sendiri",
      );
    }

    const predecessor = await prisma.task.findFirst({
      where: { id: input.predecessorId, projectId: project.id },
    });
    if (!predecessor) {
      throw new ApiError(
        422,
        "PREDECESSOR_NOT_FOUND",
        "Tugas predecessor tidak ditemukan pada proyek ini",
      );
    }

    const [successorChildCount, predecessorChildCount] = await Promise.all([
      prisma.task.count({ where: { parentId: task.id } }),
      prisma.task.count({ where: { parentId: predecessor.id } }),
    ]);
    if (successorChildCount > 0 || predecessorChildCount > 0) {
      throw new ApiError(
        422,
        "DEPENDENCY_ON_SUMMARY",
        "Dependensi hanya boleh antar tugas daun (bukan tugas induk)",
      );
    }

    const duplicate = await prisma.dependency.findUnique({
      where: {
        predecessorId_successorId: {
          predecessorId: predecessor.id,
          successorId: task.id,
        },
      },
    });
    if (duplicate) {
      throw new ApiError(
        409,
        "DUPLICATE_DEPENDENCY",
        "Dependensi untuk pasangan tugas ini sudah ada",
      );
    }

    if (await createsCycle(project.id, predecessor.id, task.id)) {
      throw new ApiError(
        422,
        "CYCLE_DETECTED",
        "Dependensi akan membentuk siklus",
      );
    }

    try {
      await prisma.dependency.create({
        data: {
          predecessorId: predecessor.id,
          successorId: task.id,
          type: input.type,
          lagDays: input.lagDays,
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(
          409,
          "DUPLICATE_DEPENDENCY",
          "Dependensi untuk pasangan tugas ini sudah ada",
        );
      }
      throw error;
    }

    const tasks = await recomputeProject(project.id);
    res.status(201).json({ tasks });
  },
);
