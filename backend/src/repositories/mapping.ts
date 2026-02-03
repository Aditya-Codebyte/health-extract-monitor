import { pool } from '../config/database.js';
import type { TestNameMapping, CreateTestNameMappingDto } from '../types/index.js';

export async function findMappingsByAccountId(accountId: string): Promise<TestNameMapping[]> {
  const result = await pool.query<TestNameMapping>(
    `SELECT * FROM test_name_mappings WHERE account_id = $1 ORDER BY source_test_name`,
    [accountId]
  );
  return result.rows;
}

export async function findMappingBySourceName(
  accountId: string,
  sourceTestName: string
): Promise<TestNameMapping | null> {
  const result = await pool.query<TestNameMapping>(
    `SELECT * FROM test_name_mappings WHERE account_id = $1 AND LOWER(source_test_name) = LOWER($2)`,
    [accountId, sourceTestName]
  );
  return result.rows[0] || null;
}

export async function createMapping(
  accountId: string,
  data: CreateTestNameMappingDto
): Promise<TestNameMapping> {
  const result = await pool.query<TestNameMapping>(
    `INSERT INTO test_name_mappings (
      account_id, source_test_name, target_loinc_code, target_canonical_id,
      confirmed_by_user, auto_matched, confidence
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (account_id, LOWER(source_test_name)) DO UPDATE SET
      target_loinc_code = EXCLUDED.target_loinc_code,
      target_canonical_id = EXCLUDED.target_canonical_id,
      confirmed_by_user = EXCLUDED.confirmed_by_user,
      auto_matched = EXCLUDED.auto_matched,
      confidence = EXCLUDED.confidence
    RETURNING *`,
    [
      accountId,
      data.source_test_name,
      data.target_loinc_code || null,
      data.target_canonical_id || null,
      data.confirmed_by_user ?? false,
      data.auto_matched ?? false,
      data.confidence || null,
    ]
  );
  return result.rows[0];
}

export async function deleteMapping(id: string, accountId: string): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM test_name_mappings WHERE id = $1 AND account_id = $2`,
    [id, accountId]
  );
  return (result.rowCount ?? 0) > 0;
}

// LOINC lookup
export async function lookupLoinc(
  testName: string
): Promise<{ loinc_num: string; shortname: string; similarity: number } | null> {
  const result = await pool.query<{ loinc_num: string; shortname: string; similarity: number }>(
    `SELECT loinc_num, shortname,
            GREATEST(
              similarity(component, $1),
              similarity(shortname, $1),
              similarity(display_name, $1)
            ) as similarity
     FROM loinc
     ORDER BY similarity DESC
     LIMIT 1`,
    [testName]
  );

  const row = result.rows[0];
  if (row && row.similarity > 0.3) {
    return row;
  }
  return null;
}

// Check cached LOINC mapping
export async function checkLoincMappingCache(
  testName: string
): Promise<{ mapped_loinc_num: string; mapped_name: string; similarity: number } | null> {
  const result = await pool.query<{ mapped_loinc_num: string; mapped_name: string; similarity: number }>(
    `SELECT mapped_loinc_num, mapped_name, similarity
     FROM loinc_mappings
     WHERE LOWER(incoming_name) = LOWER($1)`,
    [testName]
  );
  return result.rows[0] || null;
}

// Cache LOINC mapping
export async function cacheLoincMapping(
  incomingName: string,
  mappedLoincNum: string | null,
  mappedName: string | null,
  similarity: number,
  manualReview = false
): Promise<void> {
  await pool.query(
    `INSERT INTO loinc_mappings (incoming_name, mapped_loinc_num, mapped_name, similarity, manual_review)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (LOWER(incoming_name)) DO UPDATE SET
       mapped_loinc_num = EXCLUDED.mapped_loinc_num,
       mapped_name = EXCLUDED.mapped_name,
       similarity = EXCLUDED.similarity,
       manual_review = EXCLUDED.manual_review`,
    [incomingName, mappedLoincNum, mappedName, similarity, manualReview]
  );
}
