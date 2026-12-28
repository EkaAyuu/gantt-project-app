import { Router } from "express";
import {
  dependencyUpdateSchema,
  type DependencyUpdateInput,
} from "@gantt/shared";
import { prisma } from "../db.js";
import { authenticate, requireUserId } from "../middleware/auth.js";
import { requireParam, validateBody } from "../middleware/validate.js";
import { getOwnedDependency } from "../services/access.js";
import { recomputeProject } from "../services/recompute.js";

export const dependenciesRouter = Router();

dependenciesRouter.use(authenticate);

dependenciesRouter.patch(
  "/dependencies/:id",
  validateBody(dependencyUpdateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const dependency = await getOwnedDependency(requireParam(req, "id"), userId);
    const input = req.body as DependencyUpdateInput;

    await prisma.dependency.update({
      where: { id: dependency.id },
      data: { type: input.type, lagDays: input.lagDays },
    });

    const tasks = await recomputeProject(dependency.predecessor.project.id);
    res.json({ tasks });
  },
);

dependenciesRouter.delete("/dependencies/:id", async (req, res) => {
  const userId = requireUserId(req);
  const dependency = await getOwnedDependency(requireParam(req, "id"), userId);

  await prisma.dependency.delete({ where: { id: dependency.id } });
  const tasks = await recomputeProject(dependency.predecessor.project.id);
  res.json({ tasks });
});
