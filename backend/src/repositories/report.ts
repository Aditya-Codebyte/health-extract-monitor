import { pool } from '../config/database.js';
import type { Report, CreateReportDto, UpdateReportDto, UploadedFile, ProcessingState } from '../types/index.js';

export async function findReportById(id: string): Promise<Report | null> {
  const result = await pool.query<Report>(`SELECT * FROM reports WHERE id = $1`, [id]);
  return result.rows[0] || null;
}

export async function findReportsByAccountId(accountId: string): Promise<Report[]> {
  const result = await pool.query<Report>(
    `SELECT * FROM reports WHERE account_id = $1 ORDER BY created_at DESC`,
    [accountId]
  );
  return result.rows;
}

export async function findReportsByProfileId(profileId: string): Promise<Report[]> {
  const result = await pool.query<Report>(
    `SELECT * FROM reports WHERE patient_profile_id = $1 ORDER BY created_at DESC`,
    [profileId]
  );
  return result.rows;
}

export async function findReportsWithProfiles(accountId: string): Promise<
  (Report & { profile_display_name: string | null; profile_relation: string })[]
> {
  const result = await pool.query(
    `SELECT r.*, p.display_name as profile_display_name, p.relation as profile_relation
     FROM reports r
     JOIN patient_profiles p ON r.patient_profile_id = p.id
     WHERE r.account_id = $1
     ORDER BY r.created_at DESC`,
    [accountId]
  );
  return result.rows;
}

export async function createReport(accountId: string, data: CreateReportDto): Promise<Report> {
  const result = await pool.query<Report>(
    `INSERT INTO reports (account_id, patient_profile_id, original_filename, s3_key, processing_state)
     VALUES ($1, $2, $3, $4, 'pending')
     RETURNING *`,
    [accountId, data.patient_profile_id, data.original_filename, data.s3_key]
  );
  return result.rows[0];
}

export async function updateReport(id: string, data: UpdateReportDto): Promise<Report | null> {
  const updates: string[] = [];
  const values: unknown[] = [];
  let paramCount = 1;

  if (data.lab_name !== undefined) {
    updates.push(`lab_name = $${paramCount++}`);
    values.push(data.lab_name);
  }
  if (data.lab_no !== undefined) {
    updates.push(`lab_no = $${paramCount++}`);
    values.push(data.lab_no);
  }
  if (data.collection_date !== undefined) {
    updates.push(`collection_date = $${paramCount++}`);
    values.push(data.collection_date);
  }
  if (data.report_date !== undefined) {
    updates.push(`report_date = $${paramCount++}`);
    values.push(data.report_date);
  }
  if (data.processing_state !== undefined) {
    updates.push(`processing_state = $${paramCount++}`);
    values.push(data.processing_state);
  }
  if (data.confidence !== undefined) {
    updates.push(`confidence = $${paramCount++}`);
    values.push(data.confidence);
  }
  if (data.raw_json !== undefined) {
    updates.push(`raw_json = $${paramCount++}`);
    values.push(JSON.stringify(data.raw_json));
  }
  if (data.extracted_patient_name !== undefined) {
    updates.push(`extracted_patient_name = $${paramCount++}`);
    values.push(data.extracted_patient_name);
  }
  if (data.name_confirmed !== undefined) {
    updates.push(`name_confirmed = $${paramCount++}`);
    values.push(data.name_confirmed);
  }

  if (updates.length === 0) {
    return findReportById(id);
  }

  values.push(id);

  const result = await pool.query<Report>(
    `UPDATE reports SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
    values
  );
  return result.rows[0] || null;
}

export async function updateReportState(id: string, state: ProcessingState): Promise<void> {
  await pool.query(`UPDATE reports SET processing_state = $1 WHERE id = $2`, [state, id]);
}

export async function deleteReport(id: string): Promise<boolean> {
  const result = await pool.query(`DELETE FROM reports WHERE id = $1`, [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function reportBelongsToAccount(reportId: string, accountId: string): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1 FROM reports WHERE id = $1 AND account_id = $2`,
    [reportId, accountId]
  );
  return result.rowCount !== null && result.rowCount > 0;
}

// Uploaded files
export async function createUploadedFile(
  filename: string,
  s3Key: string,
  reportId?: string,
  profileId?: string
): Promise<UploadedFile> {
  const result = await pool.query<UploadedFile>(
    `INSERT INTO uploaded_files (filename, s3_key, report_id, patient_profile_id)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [filename, s3Key, reportId || null, profileId || null]
  );
  return result.rows[0];
}

export async function linkUploadedFileToReport(
  fileId: string,
  reportId: string,
  profileId: string
): Promise<void> {
  await pool.query(
    `UPDATE uploaded_files SET report_id = $1, patient_profile_id = $2 WHERE id = $3`,
    [reportId, profileId, fileId]
  );
}

export async function findUploadedFileByReportId(reportId: string): Promise<UploadedFile | null> {
  const result = await pool.query<UploadedFile>(
    `SELECT * FROM uploaded_files WHERE report_id = $1`,
    [reportId]
  );
  return result.rows[0] || null;
}
