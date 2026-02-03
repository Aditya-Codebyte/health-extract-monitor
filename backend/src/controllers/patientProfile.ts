import type { Request, Response, NextFunction } from 'express';
import * as profileService from '../services/patientProfile.js';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response.js';
import type {
  CreatePatientProfileInput,
  UpdatePatientProfileInput,
  CreateAliasInput,
} from '../validators/patientProfile.js';

// Profiles
export async function getProfiles(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const profiles = await profileService.getProfiles(accountId);
    sendSuccess(res, { profiles });
  } catch (error) {
    next(error);
  }
}

export async function getProfile(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id } = req.params;
    const profile = await profileService.getProfile(accountId, id);
    sendSuccess(res, profile);
  } catch (error) {
    next(error);
  }
}

export async function createProfile(
  req: Request<unknown, unknown, CreatePatientProfileInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const profile = await profileService.createProfile(accountId, {
      relation: req.body.relation,
      display_name: req.body.displayName,
      ordinal: req.body.ordinal,
      date_of_birth: req.body.dateOfBirth,
      approximate_age: req.body.approximateAge,
      gender: req.body.gender,
    });
    sendCreated(res, profile);
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(
  req: Request<{ id: string }, unknown, UpdatePatientProfileInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id } = req.params;
    const profile = await profileService.updateProfile(accountId, id, {
      display_name: req.body.displayName,
      date_of_birth: req.body.dateOfBirth ?? undefined,
      approximate_age: req.body.approximateAge ?? undefined,
      gender: req.body.gender ?? undefined,
      phone: req.body.phone ?? undefined,
      email: req.body.email ?? undefined,
      blood_group: req.body.bloodGroup ?? undefined,
      allergies: req.body.allergies ?? undefined,
      emergency_contact: req.body.emergencyContact ?? undefined,
      notes: req.body.notes ?? undefined,
    });
    sendSuccess(res, profile);
  } catch (error) {
    next(error);
  }
}

export async function deleteProfile(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id } = req.params;
    await profileService.deleteProfile(accountId, id);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}

// Aliases
export async function getAliases(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id } = req.params;
    const aliases = await profileService.getAliases(accountId, id);
    sendSuccess(res, { aliases });
  } catch (error) {
    next(error);
  }
}

export async function addAlias(
  req: Request<{ id: string }, unknown, CreateAliasInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id } = req.params;
    const { aliasName } = req.body;
    const alias = await profileService.addAlias(accountId, id, aliasName);
    sendCreated(res, alias);
  } catch (error) {
    next(error);
  }
}

export async function confirmAlias(
  req: Request<{ id: string; aliasId: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id, aliasId } = req.params;
    const alias = await profileService.confirmAlias(accountId, id, aliasId);
    sendSuccess(res, alias);
  } catch (error) {
    next(error);
  }
}

export async function deleteAlias(
  req: Request<{ id: string; aliasId: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id, aliasId } = req.params;
    await profileService.deleteAlias(accountId, id, aliasId);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}
