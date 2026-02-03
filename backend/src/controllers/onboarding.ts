import type { Request, Response, NextFunction } from 'express';
import * as onboardingService from '../services/onboarding.js';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response.js';
import type { SetupOnboardingInput, AddFamilyMembersInput } from '../validators/onboarding.js';

export async function getStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const status = await onboardingService.getOnboardingStatus(accountId);
    sendSuccess(res, status);
  } catch (error) {
    next(error);
  }
}

export async function setupScope(
  req: Request<unknown, unknown, SetupOnboardingInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { scope } = req.body;
    const profiles = await onboardingService.setupDataScope(accountId, scope);
    sendCreated(res, { profiles });
  } catch (error) {
    next(error);
  }
}

export async function addFamilyMembers(
  req: Request<unknown, unknown, AddFamilyMembersInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { members } = req.body;
    const profiles = await onboardingService.addFamilyMembers(accountId, members);
    sendCreated(res, { profiles });
  } catch (error) {
    next(error);
  }
}

export async function complete(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    await onboardingService.completeOnboarding(accountId);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}
