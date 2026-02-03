import { z } from 'zod';
import { relationSchema } from './patientProfile.js';

export const dataScopes = ['self', 'family', 'both'] as const;

export const setupOnboardingSchema = z.object({
  scope: z.enum(dataScopes),
});

export const familyMemberSchema = z.object({
  relation: relationSchema,
  displayName: z.string().max(128).optional(),
  ordinal: z.number().int().positive().default(1),
  dateOfBirth: z.string().date().optional(),
  approximateAge: z.number().int().positive().max(150).optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
});

export const addFamilyMembersSchema = z.object({
  members: z.array(familyMemberSchema).min(1).max(20),
});

export type DataScope = (typeof dataScopes)[number];
export type SetupOnboardingInput = z.infer<typeof setupOnboardingSchema>;
export type FamilyMemberInput = z.infer<typeof familyMemberSchema>;
export type AddFamilyMembersInput = z.infer<typeof addFamilyMembersSchema>;
