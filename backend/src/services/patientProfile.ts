import * as profileRepo from '../repositories/patientProfile.js';
import { NotFoundError, ForbiddenError } from '../middleware/error.js';
import type {
  PatientProfile,
  PatientProfileResponse,
  PatientAlias,
  CreatePatientProfileDto,
  UpdatePatientProfileDto,
} from '../types/index.js';

function toProfileResponse(profile: PatientProfile): PatientProfileResponse {
  return {
    id: profile.id,
    relation: profile.relation,
    displayName: profile.display_name,
    ordinal: profile.ordinal,
    dateOfBirth: profile.date_of_birth?.toISOString().split('T')[0] ?? null,
    approximateAge: profile.approximate_age,
    gender: profile.gender,
    phone: profile.phone,
    email: profile.email,
    bloodGroup: profile.blood_group,
    allergies: profile.allergies,
    emergencyContact: profile.emergency_contact,
    notes: profile.notes,
    createdAt: profile.created_at.toISOString(),
  };
}

interface AliasResponse {
  id: string;
  aliasName: string;
  source: 'extracted' | 'user_input';
  confirmed: boolean;
  createdAt: string;
}

function toAliasResponse(alias: PatientAlias): AliasResponse {
  return {
    id: alias.id,
    aliasName: alias.alias_name,
    source: alias.source,
    confirmed: alias.confirmed,
    createdAt: alias.created_at.toISOString(),
  };
}

export async function getProfiles(accountId: string): Promise<PatientProfileResponse[]> {
  const profiles = await profileRepo.findPatientProfilesByAccountId(accountId);
  return profiles.map(toProfileResponse);
}

export async function getProfile(
  accountId: string,
  profileId: string
): Promise<PatientProfileResponse> {
  const profile = await profileRepo.findPatientProfileById(profileId);
  if (!profile) {
    throw new NotFoundError('Patient profile not found');
  }

  if (profile.account_id !== accountId) {
    throw new ForbiddenError('Access denied');
  }

  return toProfileResponse(profile);
}

export async function createProfile(
  accountId: string,
  data: CreatePatientProfileDto
): Promise<PatientProfileResponse> {
  // Auto-assign ordinal if not provided for relations with multiplicity
  let ordinal = data.ordinal || 1;
  if (['sibling', 'child', 'other'].includes(data.relation) && !data.ordinal) {
    ordinal = await profileRepo.getNextOrdinal(accountId, data.relation);
  }

  const profile = await profileRepo.createPatientProfile(accountId, {
    ...data,
    ordinal,
  });

  return toProfileResponse(profile);
}

export async function updateProfile(
  accountId: string,
  profileId: string,
  data: UpdatePatientProfileDto
): Promise<PatientProfileResponse> {
  // Verify ownership
  const belongs = await profileRepo.profileBelongsToAccount(profileId, accountId);
  if (!belongs) {
    throw new ForbiddenError('Access denied');
  }

  const profile = await profileRepo.updatePatientProfile(profileId, data);
  if (!profile) {
    throw new NotFoundError('Patient profile not found');
  }

  return toProfileResponse(profile);
}

export async function deleteProfile(accountId: string, profileId: string): Promise<void> {
  const belongs = await profileRepo.profileBelongsToAccount(profileId, accountId);
  if (!belongs) {
    throw new ForbiddenError('Access denied');
  }

  const deleted = await profileRepo.deletePatientProfile(profileId);
  if (!deleted) {
    throw new NotFoundError('Patient profile not found');
  }
}

// Alias management
export async function getAliases(accountId: string, profileId: string): Promise<AliasResponse[]> {
  const belongs = await profileRepo.profileBelongsToAccount(profileId, accountId);
  if (!belongs) {
    throw new ForbiddenError('Access denied');
  }

  const aliases = await profileRepo.findAliasesByProfileId(profileId);
  return aliases.map(toAliasResponse);
}

export async function addAlias(
  accountId: string,
  profileId: string,
  aliasName: string
): Promise<AliasResponse> {
  const belongs = await profileRepo.profileBelongsToAccount(profileId, accountId);
  if (!belongs) {
    throw new ForbiddenError('Access denied');
  }

  const alias = await profileRepo.createAlias(profileId, aliasName, 'user_input', true);
  return toAliasResponse(alias);
}

export async function confirmAlias(
  accountId: string,
  profileId: string,
  aliasId: string
): Promise<AliasResponse> {
  const belongs = await profileRepo.profileBelongsToAccount(profileId, accountId);
  if (!belongs) {
    throw new ForbiddenError('Access denied');
  }

  const alias = await profileRepo.confirmAlias(aliasId);
  if (!alias) {
    throw new NotFoundError('Alias not found');
  }

  return toAliasResponse(alias);
}

export async function deleteAlias(
  accountId: string,
  profileId: string,
  aliasId: string
): Promise<void> {
  const belongs = await profileRepo.profileBelongsToAccount(profileId, accountId);
  if (!belongs) {
    throw new ForbiddenError('Access denied');
  }

  const deleted = await profileRepo.deleteAlias(aliasId);
  if (!deleted) {
    throw new NotFoundError('Alias not found');
  }
}
