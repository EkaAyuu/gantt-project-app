import { Router } from "express";
import {
  calendarUpdateSchema,
  formatWeekendDays,
  holidayCreateSchema,
  type CalendarUpdateInput,
  type HolidayCreateInput,
} from "@gantt/shared";
import { prisma } from "../db.js";
import { authenticate, requireUserId } from "../middleware/auth.js";
import {
  ApiError,
  isUniqueConstraintError,
} from "../middleware/error.js";
import { requireParam, validateBody } from "../middleware/validate.js";
import { getOwnedHoliday, getOwnedProject } from "../services/access.js";
import { recomputeProject } from "../services/recompute.js";

export const calendarRouter = Router();

calendarRouter.use(authenticate);

calendarRouter.put(
  "/projects/:id/calendar",
  validateBody(calendarUpdateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const project = await getOwnedProject(requireParam(req, "id"), userId);
    const input = req.body as CalendarUpdateInput;

    await prisma.project.update({
      where: { id: project.id },
      data: { weekendDays: formatWeekendDays(input.weekendDays) },
    });

    const tasks = await recomputeProject(project.id);
    res.json({ tasks });
  },
);

calendarRouter.post(
  "/projects/:id/holidays",
  validateBody(holidayCreateSchema),
  async (req, res) => {
    const userId = requireUserId(req);
    const project = await getOwnedProject(requireParam(req, "id"), userId);
    const input = req.body as HolidayCreateInput;

    try {
      await prisma.holiday.create({
        data: { projectId: project.id, date: input.date, name: input.name },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(
          409,
          "DUPLICATE_HOLIDAY",
          "Hari libur pada tanggal tersebut sudah ada",
        );
      }
      throw error;
    }

    const tasks = await recomputeProject(project.id);
    res.status(201).json({ tasks });
  },
);

calendarRouter.delete("/holidays/:id", async (req, res) => {
  const userId = requireUserId(req);
  const holiday = await getOwnedHoliday(requireParam(req, "id"), userId);

  await prisma.holiday.delete({ where: { id: holiday.id } });
  const tasks = await recomputeProject(holiday.project.id);
  res.json({ tasks });
});
