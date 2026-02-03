import type { Request, Response, NextFunction } from 'express';
import * as reportService from '../services/report.js';
import { sendSuccess, sendNoContent } from '../utils/response.js';

export async function getReports(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const reports = await reportService.getReports(accountId);
    sendSuccess(res, { reports });
  } catch (error) {
    next(error);
  }
}

export async function getReport(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id } = req.params;
    const report = await reportService.getReport(accountId, id);
    sendSuccess(res, report);
  } catch (error) {
    next(error);
  }
}

export async function deleteReport(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id } = req.params;
    await reportService.deleteReport(accountId, id);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}

export async function confirmName(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id } = req.params;
    await reportService.confirmReportName(accountId, id);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}
