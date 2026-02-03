import type { Request, Response, NextFunction } from 'express';
import * as reportService from '../services/report.js';
import * as profileService from '../services/patientProfile.js';
import { sendSuccess } from '../utils/response.js';

export async function getDashboard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;

    const [reports, profiles] = await Promise.all([
      reportService.getReports(accountId),
      profileService.getProfiles(accountId),
    ]);

    sendSuccess(res, {
      reports,
      profiles,
    });
  } catch (error) {
    next(error);
  }
}
