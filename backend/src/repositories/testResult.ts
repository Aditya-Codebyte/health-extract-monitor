import { pool } from '../config/database.js';
import type { TestResult, CreateTestResultDto, CanonicalConcept } from '../types/index.js';

export async function findTestResultsByReportId(reportId: string): Promise<TestResult[]> {
  const result = await pool.query<TestResult>(
    `SELECT * FROM test_results WHERE report_id = $1 ORDER BY test_category, test_name`,
    [reportId]
  );
  return result.rows;
}

export async function findTestResultsByProfileId(profileId: string): Promise<TestResult[]> {
  const result = await pool.query<TestResult>(
    `SELECT * FROM test_results WHERE patient_profile_id = $1 ORDER BY test_date DESC, test_name`,
    [profileId]
  );
  return result.rows;
}

export async function findTestResultsByGroupingKey(
  profileId: string,
  groupingKey: string
): Promise<TestResult[]> {
  const result = await pool.query<TestResult>(
    `SELECT * FROM test_results
     WHERE patient_profile_id = $1 AND grouping_key = $2
     ORDER BY test_date ASC`,
    [profileId, groupingKey]
  );
  return result.rows;
}

export async function createTestResult(data: CreateTestResultDto): Promise<TestResult> {
  const result = await pool.query<TestResult>(
    `INSERT INTO test_results (
      report_id, patient_profile_id, test_name, test_category,
      result_value, numeric_value, unit, ref_low, ref_high, flag, test_date,
      match_tier, match_confidence, match_color,
      loinc_code, loinc_display_name, canonical_concept_id, canonical_test_key, grouping_key
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
    RETURNING *`,
    [
      data.report_id,
      data.patient_profile_id,
      data.test_name,
      data.test_category || null,
      data.result_value || null,
      data.numeric_value || null,
      data.unit || null,
      data.ref_low || null,
      data.ref_high || null,
      data.flag || null,
      data.test_date || null,
      data.match_tier,
      data.match_confidence || null,
      data.match_color,
      data.loinc_code || null,
      data.loinc_display_name || null,
      data.canonical_concept_id || null,
      data.canonical_test_key || null,
      data.grouping_key || null,
    ]
  );
  return result.rows[0];
}

export async function bulkCreateTestResults(tests: CreateTestResultDto[]): Promise<number> {
  if (tests.length === 0) return 0;

  const values: unknown[] = [];
  const placeholders: string[] = [];
  let paramIndex = 1;

  for (const test of tests) {
    placeholders.push(
      `($${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++})`
    );
    values.push(
      test.report_id,
      test.patient_profile_id,
      test.test_name,
      test.test_category || null,
      test.result_value || null,
      test.numeric_value || null,
      test.unit || null,
      test.ref_low || null,
      test.ref_high || null,
      test.flag || null,
      test.test_date || null,
      test.match_tier,
      test.match_confidence || null,
      test.match_color,
      test.loinc_code || null,
      test.loinc_display_name || null,
      test.canonical_concept_id || null,
      test.canonical_test_key || null,
      test.grouping_key || null
    );
  }

  const query = `
    INSERT INTO test_results (
      report_id, patient_profile_id, test_name, test_category,
      result_value, numeric_value, unit, ref_low, ref_high, flag, test_date,
      match_tier, match_confidence, match_color,
      loinc_code, loinc_display_name, canonical_concept_id, canonical_test_key, grouping_key
    )
    VALUES ${placeholders.join(', ')}
  `;

  const result = await pool.query(query, values);
  return result.rowCount ?? 0;
}

export async function deleteTestResultsByReportId(reportId: string): Promise<number> {
  const result = await pool.query(`DELETE FROM test_results WHERE report_id = $1`, [reportId]);
  return result.rowCount ?? 0;
}

// Canonical concepts
export async function findCanonicalConceptByKey(conceptKey: string): Promise<CanonicalConcept | null> {
  const result = await pool.query<CanonicalConcept>(
    `SELECT * FROM canonical_concepts WHERE concept_key = $1`,
    [conceptKey]
  );
  return result.rows[0] || null;
}

export async function findCanonicalConceptsByCategory(category: string): Promise<CanonicalConcept[]> {
  const result = await pool.query<CanonicalConcept>(
    `SELECT * FROM canonical_concepts WHERE category = $1 ORDER BY display_name`,
    [category]
  );
  return result.rows;
}

// Get unique grouping keys for a profile (for trend visualization)
export async function getUniqueGroupingKeys(profileId: string): Promise<{ grouping_key: string; count: number }[]> {
  const result = await pool.query<{ grouping_key: string; count: number }>(
    `SELECT grouping_key, COUNT(*) as count
     FROM test_results
     WHERE patient_profile_id = $1 AND grouping_key IS NOT NULL
     GROUP BY grouping_key
     ORDER BY count DESC`,
    [profileId]
  );
  return result.rows;
}
