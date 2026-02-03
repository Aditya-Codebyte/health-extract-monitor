import type { Request, Response, NextFunction } from 'express';
import * as testNormService from '../services/testNormalization.js';
import * as profileRepo from '../repositories/patientProfile.js';
import * as reportRepo from '../repositories/report.js';
import { sendSuccess } from '../utils/response.js';
import { ForbiddenError, NotFoundError } from '../middleware/error.js';

export async function getTestResultsByReport(
  req: Request<{ reportId: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { reportId } = req.params;

    // Verify access
    const belongs = await reportRepo.reportBelongsToAccount(reportId, accountId);
    if (!belongs) {
      throw new ForbiddenError('Access denied');
    }

    const results = await testNormService.getTestResultsByReportId(reportId);
    sendSuccess(res, results);
  } catch (error) {
    next(error);
  }
}

export async function getTestHistory(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id: profileId } = req.params;

    // Verify access
    const belongs = await profileRepo.profileBelongsToAccount(profileId, accountId);
    if (!belongs) {
      throw new ForbiddenError('Access denied');
    }

    const results = await testNormService.getTestResultsByProfileId(profileId);
    sendSuccess(res, results);
  } catch (error) {
    next(error);
  }
}

export async function getTestTrend(
  req: Request<{ id: string; groupingKey: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id: profileId, groupingKey } = req.params;

    // Verify access
    const belongs = await profileRepo.profileBelongsToAccount(profileId, accountId);
    if (!belongs) {
      throw new ForbiddenError('Access denied');
    }

    // Decode the grouping key (it may be URL encoded)
    const decodedKey = decodeURIComponent(groupingKey);
    const results = await testNormService.getTestTrend(profileId, decodedKey);

    if (results.length === 0) {
      throw new NotFoundError('No test results found for this grouping key');
    }

    sendSuccess(res, results);
  } catch (error) {
    next(error);
  }
}
