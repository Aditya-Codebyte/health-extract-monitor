import * as accountRepo from '../repositories/account.js';
import * as profileRepo from '../repositories/patientProfile.js';
import { NotFoundError, ConflictError } from '../middleware/error.js';
import type { PatientProfile, PatientProfileResponse, Relation } from '../types/index.js';
import type { DataScope, FamilyMemberInput } from '../validators/onboarding.js';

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

export async function getOnboardingStatus(
  accountId: string
): Promise<{ complete: boolean; profileCount: number }> {
  const account = await accountRepo.findAccountById(accountId);
  if (!account) {
    throw new NotFoundError('Account not found');
  }

  const profiles = await profileRepo.findPatientProfilesByAccountId(accountId);

  return {
    complete: account.onboarding_complete,
    profileCount: profiles.length,
  };
}

export async function setupDataScope(
  accountId: string,
  scope: DataScope
): Promise<PatientProfileResponse[]> {
  const account = await accountRepo.findAccountById(accountId);
  if (!account) {
    throw new NotFoundError('Account not found');
  }

  const createdProfiles: PatientProfile[] = [];

  // If scope includes 'self' or 'both', create self profile
  if (scope === 'self' || scope === 'both') {
    const existingSelf = await profileRepo.findPatientProfileByRelation(accountId, 'self');
    if (!existingSelf) {
      const selfProfile = await profileRepo.createPatientProfile(accountId, {
        relation: 'self',
        display_name: 'Me',
        ordinal: 1,
      });
      createdProfiles.push(selfProfile);
    }
  }

  return createdProfiles.map(toProfileResponse);
}

export async function addFamilyMembers(
  accountId: string,
  members: FamilyMemberInput[]
): Promise<PatientProfileResponse[]> {
  const account = await accountRepo.findAccountById(accountId);
  if (!account) {
    throw new NotFoundError('Account not found');
  }

  const createdProfiles: PatientProfile[] = [];

  // Group members by relation to handle ordinals properly
  const membersByRelation = new Map<Relation, FamilyMemberInput[]>();
  for (const member of members) {
    const existing = membersByRelation.get(member.relation) || [];
    existing.push(member);
    membersByRelation.set(member.relation, existing);
  }

  for (const [relation, relationMembers] of membersByRelation) {
    // Get next ordinal for this relation
    let nextOrdinal = await profileRepo.getNextOrdinal(accountId, relation);

    for (const member of relationMembers) {
      // Use provided ordinal or auto-increment
      const ordinal = member.ordinal ?? nextOrdinal++;

      // Check for conflict
      const existing = await profileRepo.findPatientProfileByRelation(accountId, relation, ordinal);
      if (existing) {
        throw new ConflictError(`Profile for ${relation} #${ordinal} already exists`);
      }

      const profile = await profileRepo.createPatientProfile(accountId, {
        relation: member.relation,
        display_name: member.displayName,
        ordinal,
        date_of_birth: member.dateOfBirth,
        approximate_age: member.approximateAge,
        gender: member.gender,
      });
      createdProfiles.push(profile);
    }
  }

  return createdProfiles.map(toProfileResponse);
}

export async function completeOnboarding(accountId: string): Promise<void> {
  const account = await accountRepo.findAccountById(accountId);
  if (!account) {
    throw new NotFoundError('Account not found');
  }

  // Verify at least one profile exists
  const profiles = await profileRepo.findPatientProfilesByAccountId(accountId);
  if (profiles.length === 0) {
    throw new ConflictError('At least one patient profile is required');
  }

  await accountRepo.markOnboardingComplete(accountId);
}
