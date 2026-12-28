import { Router } from "express";
import {
  DEFAULT_WEEKEND_DAYS,
  formatWeekendDays,
  projectCreateSchema,
  projectUpdateSchema,
  type ProjectCreateInput,
  type ProjectUpdateInput,
} from "@gantt/shared";
import { prisma } from "../db.js";
import { authenticate, requireUserId } from "../middleware/auth.js";
import { validateBody, requireParam } from "../middleware/validate.js";
import { getOwnedProject } from "../services/access.js";
import { buildProjectSnapshot, toProjectDto } from "../services/snapshot.js";

export const projectsRouter = Router();

projectsRouter.use(authenticate);

projectsRouter.get("/projects", async (req, res) => {
  const userId = requireUserId(req);
  const projects = await prisma.project.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: "desc" },
  });
  res.json(projects.map(toProjectDto));
});

projectsRouter.post(
  "/projects",
  validateBody(projectCreateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const input = req.body as ProjectCreateInput;
    const weekendDays = formatWeekendDays(
      input.weekendDays ?? DEFAULT_WEEKEND_DAYS,
    );

    const project = await prisma.project.create({
      data: {
        ownerId: userId,
        name: input.name,
        description: input.description ?? null,
        startDate: input.startDate,
        weekendDays,
      },
    });

    res.status(201).json(toProjectDto(project));
  },
);

projectsRouter.get("/projects/:id", async (req, res) => {
  const userId = requireUserId(req);
  const project = await getOwnedProject(requireParam(req, "id"), userId);
  res.json(await buildProjectSnapshot(project));
});

projectsRouter.patch(
  "/projects/:id",
  validateBody(projectUpdateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const project = await getOwnedProject(requireParam(req, "id"), userId);
    const input = req.body as ProjectUpdateInput;

    const updated = await prisma.project.update({
      where: { id: project.id },
      data: {
        name: input.name,
        description: input.description,
        startDate: input.startDate,
      },
    });

    res.json(toProjectDto(updated));
  },
);

projectsRouter.delete("/projects/:id", async (req, res) => {
  const userId = requireUserId(req);
  const project = await getOwnedProject(requireParam(req, "id"), userId);
  await prisma.project.delete({ where: { id: project.id } });
  res.status(204).send();
});
