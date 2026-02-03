import { pool } from '../config/database.js';
import type {
  PatientProfile,
  CreatePatientProfileDto,
  UpdatePatientProfileDto,
  PatientAlias,
  Relation,
} from '../types/index.js';

export async function findPatientProfileById(id: string): Promise<PatientProfile | null> {
  const result = await pool.query<PatientProfile>(
    `SELECT * FROM patient_profiles WHERE id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

export async function findPatientProfilesByAccountId(accountId: string): Promise<PatientProfile[]> {
  const result = await pool.query<PatientProfile>(
    `SELECT * FROM patient_profiles WHERE account_id = $1 ORDER BY relation, ordinal`,
    [accountId]
  );
  return result.rows;
}

export async function findPatientProfileByRelation(
  accountId: string,
  relation: Relation,
  ordinal = 1
): Promise<PatientProfile | null> {
  const result = await pool.query<PatientProfile>(
    `SELECT * FROM patient_profiles WHERE account_id = $1 AND relation = $2 AND ordinal = $3`,
    [accountId, relation, ordinal]
  );
  return result.rows[0] || null;
}

export async function createPatientProfile(
  accountId: string,
  data: CreatePatientProfileDto
): Promise<PatientProfile> {
  const result = await pool.query<PatientProfile>(
    `INSERT INTO patient_profiles (
      account_id, relation, display_name, ordinal, date_of_birth, approximate_age, gender
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING *`,
    [
      accountId,
      data.relation,
      data.display_name || null,
      data.ordinal || 1,
      data.date_of_birth || null,
      data.approximate_age || null,
      data.gender || null,
    ]
  );
  return result.rows[0];
}

export async function updatePatientProfile(
  id: string,
  data: UpdatePatientProfileDto
): Promise<PatientProfile | null> {
  const updates: string[] = [];
  const values: unknown[] = [];
  let paramCount = 1;

  if (data.display_name !== undefined) {
    updates.push(`display_name = $${paramCount++}`);
    values.push(data.display_name);
  }
  if (data.date_of_birth !== undefined) {
    updates.push(`date_of_birth = $${paramCount++}`);
    values.push(data.date_of_birth);
  }
  if (data.approximate_age !== undefined) {
    updates.push(`approximate_age = $${paramCount++}`);
    values.push(data.approximate_age);
  }
  if (data.gender !== undefined) {
    updates.push(`gender = $${paramCount++}`);
    values.push(data.gender);
  }
  if (data.phone !== undefined) {
    updates.push(`phone = $${paramCount++}`);
    values.push(data.phone);
  }
  if (data.email !== undefined) {
    updates.push(`email = $${paramCount++}`);
    values.push(data.email);
  }
  if (data.blood_group !== undefined) {
    updates.push(`blood_group = $${paramCount++}`);
    values.push(data.blood_group);
  }
  if (data.allergies !== undefined) {
    updates.push(`allergies = $${paramCount++}`);
    values.push(data.allergies);
  }
  if (data.emergency_contact !== undefined) {
    updates.push(`emergency_contact = $${paramCount++}`);
    values.push(data.emergency_contact);
  }
  if (data.notes !== undefined) {
    updates.push(`notes = $${paramCount++}`);
    values.push(data.notes);
  }

  if (updates.length === 0) {
    return findPatientProfileById(id);
  }

  updates.push(`updated_at = NOW()`);
  values.push(id);

  const result = await pool.query<PatientProfile>(
    `UPDATE patient_profiles SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
    values
  );
  return result.rows[0] || null;
}

export async function deletePatientProfile(id: string): Promise<boolean> {
  const result = await pool.query(`DELETE FROM patient_profiles WHERE id = $1`, [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function profileBelongsToAccount(profileId: string, accountId: string): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1 FROM patient_profiles WHERE id = $1 AND account_id = $2`,
    [profileId, accountId]
  );
  return result.rowCount !== null && result.rowCount > 0;
}

// Aliases
export async function findAliasesByProfileId(profileId: string): Promise<PatientAlias[]> {
  const result = await pool.query<PatientAlias>(
    `SELECT * FROM patient_aliases WHERE patient_profile_id = $1 ORDER BY created_at DESC`,
    [profileId]
  );
  return result.rows;
}

export async function createAlias(
  profileId: string,
  aliasName: string,
  source: 'extracted' | 'user_input' = 'user_input',
  confirmed = false
): Promise<PatientAlias> {
  const result = await pool.query<PatientAlias>(
    `INSERT INTO patient_aliases (patient_profile_id, alias_name, source, confirmed)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (patient_profile_id, LOWER(alias_name)) DO UPDATE SET
       source = EXCLUDED.source,
       confirmed = CASE WHEN EXCLUDED.confirmed THEN true ELSE patient_aliases.confirmed END
     RETURNING *`,
    [profileId, aliasName, source, confirmed]
  );
  return result.rows[0];
}

export async function confirmAlias(aliasId: string): Promise<PatientAlias | null> {
  const result = await pool.query<PatientAlias>(
    `UPDATE patient_aliases SET confirmed = true WHERE id = $1 RETURNING *`,
    [aliasId]
  );
  return result.rows[0] || null;
}

export async function deleteAlias(aliasId: string): Promise<boolean> {
  const result = await pool.query(`DELETE FROM patient_aliases WHERE id = $1`, [aliasId]);
  return (result.rowCount ?? 0) > 0;
}

// Get next ordinal for a relation
export async function getNextOrdinal(accountId: string, relation: Relation): Promise<number> {
  const result = await pool.query<{ max_ordinal: number | null }>(
    `SELECT MAX(ordinal) as max_ordinal FROM patient_profiles WHERE account_id = $1 AND relation = $2`,
    [accountId, relation]
  );
  return (result.rows[0]?.max_ordinal ?? 0) + 1;
}
