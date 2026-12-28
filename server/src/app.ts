import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import type { HealthResponse } from "@gantt/shared";
import { config } from "./config.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { analysisRouter } from "./routes/analysis.js";
import { assignmentsRouter } from "./routes/assignments.js";
import { authRouter } from "./routes/auth.js";
import { calendarRouter } from "./routes/calendar.js";
import { dependenciesRouter } from "./routes/dependencies.js";
import { projectsRouter } from "./routes/projects.js";
import { resourcesRouter } from "./routes/resources.js";
import { tasksRouter } from "./routes/tasks.js";

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  // Hanya client development yang diizinkan memanggil API langsung.
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    const body: HealthResponse = {
      status: "ok",
      timestamp: new Date().toISOString(),
    };
    res.json(body);
  });

  app.use("/api", authRouter);
  app.use("/api", projectsRouter);
  app.use("/api", tasksRouter);
  app.use("/api", dependenciesRouter);
  app.use("/api", resourcesRouter);
  app.use("/api", assignmentsRouter);
  app.use("/api", calendarRouter);
  app.use("/api", analysisRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
