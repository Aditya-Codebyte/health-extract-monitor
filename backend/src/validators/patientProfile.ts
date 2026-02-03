import { z } from 'zod';

export const relationSchema = z.enum([
  'self',
  'father',
  'mother',
  'spouse',
  'child',
  'sibling',
  'other',
]);

export const createPatientProfileSchema = z.object({
  relation: relationSchema,
  displayName: z.string().max(128).optional(),
  ordinal: z.number().int().positive().default(1),
  dateOfBirth: z.string().date().optional(),
  approximateAge: z.number().int().positive().max(150).optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
});

export const updatePatientProfileSchema = z.object({
  displayName: z.string().max(128).optional(),
  dateOfBirth: z.string().date().optional().nullable(),
  approximateAge: z.number().int().positive().max(150).optional().nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  email: z.string().email().optional().nullable(),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']).optional().nullable(),
  allergies: z.string().max(1000).optional().nullable(),
  emergencyContact: z.string().max(255).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

export const createAliasSchema = z.object({
  aliasName: z.string().min(1).max(255),
});

export type CreatePatientProfileInput = z.infer<typeof createPatientProfileSchema>;
export type UpdatePatientProfileInput = z.infer<typeof updatePatientProfileSchema>;
export type CreateAliasInput = z.infer<typeof createAliasSchema>;
