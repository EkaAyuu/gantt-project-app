import { Router } from "express";
import {
  assignmentCreateSchema,
  assignmentUpdateSchema,
  type AssignmentCreateInput,
  type AssignmentUpdateInput,
} from "@gantt/shared";
import { prisma } from "../db.js";
import { authenticate, requireUserId } from "../middleware/auth.js";
import {
  ApiError,
  isUniqueConstraintError,
} from "../middleware/error.js";
import { requireParam, validateBody } from "../middleware/validate.js";
import { getOwnedAssignment, getOwnedTask } from "../services/access.js";
import { toAssignmentDto } from "../services/snapshot.js";

export const assignmentsRouter = Router();

assignmentsRouter.use(authenticate);

assignmentsRouter.post(
  "/tasks/:id/assignments",
  validateBody(assignmentCreateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const task = await getOwnedTask(requireParam(req, "id"), userId);
    const project = task.project;
    const input = req.body as AssignmentCreateInput;

    const childCount = await prisma.task.count({ where: { parentId: task.id } });
    if (childCount > 0) {
      throw new ApiError(
        422,
        "ASSIGNMENT_ON_SUMMARY",
        "Alokasi hanya boleh untuk tugas daun (bukan tugas induk)",
      );
    }

    const resource = await prisma.resource.findFirst({
      where: { id: input.resourceId, projectId: project.id },
    });
    if (!resource) {
      throw new ApiError(
        422,
        "RESOURCE_NOT_FOUND",
        "Anggota tim tidak ditemukan pada proyek ini",
      );
    }

    try {
      const assignment = await prisma.assignment.create({
        data: {
          taskId: task.id,
          resourceId: resource.id,
          allocationPercent: input.allocationPercent,
        },
      });
      res.status(201).json(toAssignmentDto(assignment));
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(
          409,
          "DUPLICATE_ASSIGNMENT",
          "Anggota ini sudah dialokasikan pada tugas tersebut",
        );
      }
      throw error;
    }
  },
);

assignmentsRouter.patch(
  "/assignments/:id",
  validateBody(assignmentUpdateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const assignment = await getOwnedAssignment(requireParam(req, "id"), userId);
    const input = req.body as AssignmentUpdateInput;

    const updated = await prisma.assignment.update({
      where: { id: assignment.id },
      data: { allocationPercent: input.allocationPercent },
    });

    res.json(toAssignmentDto(updated));
  },
);

assignmentsRouter.delete("/assignments/:id", async (req, res) => {
  const userId = requireUserId(req);
  const assignment = await getOwnedAssignment(requireParam(req, "id"), userId);
  await prisma.assignment.delete({ where: { id: assignment.id } });
  res.status(204).send();
});
