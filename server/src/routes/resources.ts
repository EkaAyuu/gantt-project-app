import { Router } from "express";
import {
  resourceCreateSchema,
  resourceUpdateSchema,
  type ResourceCreateInput,
  type ResourceUpdateInput,
} from "@gantt/shared";
import { prisma } from "../db.js";
import { authenticate, requireUserId } from "../middleware/auth.js";
import { requireParam, validateBody } from "../middleware/validate.js";
import { getOwnedProject, getOwnedResource } from "../services/access.js";
import { toResourceDto } from "../services/snapshot.js";

export const resourcesRouter = Router();

resourcesRouter.use(authenticate);

resourcesRouter.get("/projects/:id/resources", async (req, res) => {
  const userId = requireUserId(req);
  const project = await getOwnedProject(requireParam(req, "id"), userId);
  const resources = await prisma.resource.findMany({
    where: { projectId: project.id },
    orderBy: { name: "asc" },
  });
  res.json(resources.map(toResourceDto));
});

resourcesRouter.post(
  "/projects/:id/resources",
  validateBody(resourceCreateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const project = await getOwnedProject(requireParam(req, "id"), userId);
    const input = req.body as ResourceCreateInput;

    const resource = await prisma.resource.create({
      data: {
        projectId: project.id,
        name: input.name,
        email: input.email,
        role: input.role,
        salary: input.salary,
      },
    });

    res.status(201).json(toResourceDto(resource));
  },
);

resourcesRouter.patch(
  "/resources/:id",
  validateBody(resourceUpdateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const resource = await getOwnedResource(requireParam(req, "id"), userId);
    const input = req.body as ResourceUpdateInput;

    const updated = await prisma.resource.update({
      where: { id: resource.id },
      data: {
        name: input.name,
        email: input.email,
        role: input.role,
        salary: input.salary,
      },
    });

    res.json(toResourceDto(updated));
  },
);

resourcesRouter.delete("/resources/:id", async (req, res) => {
  const userId = requireUserId(req);
  const resource = await getOwnedResource(requireParam(req, "id"), userId);
  await prisma.resource.delete({ where: { id: resource.id } });
  res.status(204).send();
});
