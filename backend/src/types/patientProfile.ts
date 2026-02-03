export type Relation = 'self' | 'father' | 'mother' | 'spouse' | 'child' | 'sibling' | 'other';

export interface PatientProfile {
  id: string;
  account_id: string;
  family_group_id: string | null;
  relation: Relation;
  display_name: string | null;
  ordinal: number;
  date_of_birth: Date | null;
  approximate_age: number | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  blood_group: string | null;
  allergies: string | null;
  emergency_contact: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreatePatientProfileDto {
  relation: Relation;
  display_name?: string;
  ordinal?: number;
  date_of_birth?: string;
  approximate_age?: number;
  gender?: string;
}

export interface UpdatePatientProfileDto {
  display_name?: string;
  date_of_birth?: string;
  approximate_age?: number;
  gender?: string;
  phone?: string;
  email?: string;
  blood_group?: string;
  allergies?: string;
  emergency_contact?: string;
  notes?: string;
}

export interface PatientProfileResponse {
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
  patient_profile_id: string;
  alias_name: string;
  source: 'extracted' | 'user_input';
  confirmed: boolean;
  created_at: Date;
}

export interface FamilyGroup {
  id: string;
  account_id: string;
  name: string | null;
  created_at: Date;
}
