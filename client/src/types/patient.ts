export type Relation = 'self' | 'father' | 'mother' | 'spouse' | 'child' | 'sibling' | 'other';

export interface PatientProfile {
  id: string;
  relation: Relation;
  displayName: string | null;
  ordinal: number;
  dateOfBirth: string | null;
  approximateAge: number | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  bloodGroup: string | null;
  allergies: string | null;
  emergencyContact: string | null;
  notes: string | null;
  createdAt: string;
}

export interface PatientAlias {
  id: string;
  aliasName: string;
  source: 'extracted' | 'user_input';
  confirmed: boolean;
  createdAt: string;
}

export interface CreatePatientProfileDto {
  relation: Relation;
  displayName?: string;
  ordinal?: number;
  dateOfBirth?: string;
  approximateAge?: number;
  gender?: string;
}

export interface UpdatePatientProfileDto {
  displayName?: string;
  dateOfBirth?: string;
  approximateAge?: number;
  gender?: string;
  phone?: string;
  email?: string;
  bloodGroup?: string;
  allergies?: string;
  emergencyContact?: string;
  notes?: string;
}
