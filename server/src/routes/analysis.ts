import { Router } from "express";
import { authenticate, requireUserId } from "../middleware/auth.js";
import { requireParam } from "../middleware/validate.js";
import { getOwnedProject } from "../services/access.js";
import { buildAnalysis } from "../services/analysis.js";

export const analysisRouter = Router();

analysisRouter.use(authenticate);

analysisRouter.get("/projects/:id/analysis", async (req, res) => {
  const userId = requireUserId(req);
  const project = await getOwnedProject(requireParam(req, "id"), userId);
  res.json(await buildAnalysis(project));
});
