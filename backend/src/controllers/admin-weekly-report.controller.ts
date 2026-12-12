import type { Request, Response } from "express";

import {
  getWeeklyReport,
  setPlanStepDone,
  WeeklyReportError,
} from "../services/weekly-report.service.js";
import {
  planStepDoneSchema,
  planStepParamsSchema,
  weekQuerySchema,
} from "../validators/weekly-report.validator.js";

// Sends a WeeklyReportError as { message }, and rethrows anything else
function sendWeeklyReportError(res: Response, error: unknown) {
  if (!(error instanceof WeeklyReportError)) throw error;
  res.status(error.status).json({ message: error.message });
}

export async function getAdminWeeklyReport(req: Request, res: Response) {
  const query = weekQuerySchema.safeParse(req.query);

  if (!query.success) {
    res.status(400).json({ message: "Pick a week like 2026-12-01." });
    return;
  }

  try {
    res.json(await getWeeklyReport(query.data.week));
  } catch (error) {
    sendWeeklyReportError(res, error);
  }
}

export async function updatePlanStep(req: Request, res: Response) {
  const params = planStepParamsSchema.safeParse(req.params);
  const body = planStepDoneSchema.safeParse(req.body);

  if (!params.success || !body.success) {
    res.status(400).json({ message: "Send done as true or false." });
    return;
  }

  try {
    await setPlanStepDone(params.data.week, params.data.step, body.data.done);
    res.status(204).end();
  } catch (error) {
    sendWeeklyReportError(res, error);
  }
}
