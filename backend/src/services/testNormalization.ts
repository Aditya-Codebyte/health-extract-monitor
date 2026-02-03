import * as mappingRepo from '../repositories/mapping.js';
import * as testResultRepo from '../repositories/testResult.js';
import type {
  CreateTestResultDto,
  MatchTier,
  MatchColor,
  Flag,
  TestResultResponse,
  TestResult,
} from '../types/index.js';

interface ExtractedTest {
  test_name: string;
  result_value?: string | number | null;
  numeric_value?: number | null;
  unit?: string | null;
  ref_low?: number | null;
  ref_high?: number | null;
  loinc_code?: string | null;
  loinc_display_name?: string | null;
  similarity_score?: number | null;
}

interface NormalizationResult {
  matchTier: MatchTier;
  matchColor: MatchColor;
  matchConfidence: number | null;
  loincCode: string | null;
  loincDisplayName: string | null;
  canonicalConceptId: string | null;
  canonicalTestKey: string | null;
  groupingKey: string | null;
}

const LOINC_THRESHOLD = 0.8;

// Canonical test mappings for common tests
const CANONICAL_MAPPINGS: Record<string, { key: string; category: string }> = {
  // CBC tests
  hemoglobin: { key: 'CBC:HEMOGLOBIN', category: 'CBC' },
  hb: { key: 'CBC:HEMOGLOBIN', category: 'CBC' },
  rbc: { key: 'CBC:RBC', category: 'CBC' },
  wbc: { key: 'CBC:WBC', category: 'CBC' },
  platelet: { key: 'CBC:PLATELET', category: 'CBC' },
  hematocrit: { key: 'CBC:HEMATOCRIT', category: 'CBC' },
  pcv: { key: 'CBC:HEMATOCRIT', category: 'CBC' },
  mcv: { key: 'CBC:MCV', category: 'CBC' },
  mch: { key: 'CBC:MCH', category: 'CBC' },
  mchc: { key: 'CBC:MCHC', category: 'CBC' },
  rdw: { key: 'CBC:RDW', category: 'CBC' },

  // Lipid profile
  cholesterol: { key: 'LIPID:TOTAL_CHOLESTEROL', category: 'Lipid Profile' },
  'total cholesterol': { key: 'LIPID:TOTAL_CHOLESTEROL', category: 'Lipid Profile' },
  hdl: { key: 'LIPID:HDL', category: 'Lipid Profile' },
  ldl: { key: 'LIPID:LDL', category: 'Lipid Profile' },
  triglyceride: { key: 'LIPID:TRIGLYCERIDES', category: 'Lipid Profile' },
  vldl: { key: 'LIPID:VLDL', category: 'Lipid Profile' },

  // Metabolic
  glucose: { key: 'METABOLIC:GLUCOSE', category: 'Metabolic' },
  'blood sugar': { key: 'METABOLIC:GLUCOSE', category: 'Metabolic' },
  fasting: { key: 'METABOLIC:FASTING_GLUCOSE', category: 'Metabolic' },
  hba1c: { key: 'METABOLIC:HBA1C', category: 'Metabolic' },

  // Kidney
  creatinine: { key: 'RENAL:CREATININE', category: 'Renal' },
  urea: { key: 'RENAL:UREA', category: 'Renal' },
  bun: { key: 'RENAL:BUN', category: 'Renal' },
  'uric acid': { key: 'RENAL:URIC_ACID', category: 'Renal' },

  // Liver
  sgot: { key: 'LFT:SGOT', category: 'LFT' },
  ast: { key: 'LFT:SGOT', category: 'LFT' },
  sgpt: { key: 'LFT:SGPT', category: 'LFT' },
  alt: { key: 'LFT:SGPT', category: 'LFT' },
  bilirubin: { key: 'LFT:BILIRUBIN', category: 'LFT' },
  'alkaline phosphatase': { key: 'LFT:ALP', category: 'LFT' },
  alp: { key: 'LFT:ALP', category: 'LFT' },

  // Thyroid
  tsh: { key: 'THYROID:TSH', category: 'Thyroid' },
  t3: { key: 'THYROID:T3', category: 'Thyroid' },
  t4: { key: 'THYROID:T4', category: 'Thyroid' },
};

function normalizeTestName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function findCanonicalMapping(testName: string): { key: string; category: string } | null {
  const normalized = normalizeTestName(testName);

  // Direct match
  if (CANONICAL_MAPPINGS[normalized]) {
    return CANONICAL_MAPPINGS[normalized];
  }

  // Partial match
  for (const [key, value] of Object.entries(CANONICAL_MAPPINGS)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return value;
    }
  }

  return null;
}

function categorizeTest(testName: string): string {
  const lower = testName.toLowerCase();

  if (
    lower.includes('hemoglobin') ||
    lower.includes('rbc') ||
    lower.includes('wbc') ||
    lower.includes('platelet')
  ) {
    return 'CBC';
  }
  if (
    lower.includes('cholesterol') ||
    lower.includes('hdl') ||
    lower.includes('ldl') ||
    lower.includes('triglyceride')
  ) {
    return 'Lipid Profile';
  }
  if (
    lower.includes('sgot') ||
    lower.includes('sgpt') ||
    lower.includes('bilirubin') ||
    lower.includes('ast') ||
    lower.includes('alt')
  ) {
    return 'LFT';
  }
  if (lower.includes('creatinine') || lower.includes('urea') || lower.includes('uric')) {
    return 'Renal';
  }
  if (lower.includes('glucose') || lower.includes('sugar') || lower.includes('hba1c')) {
    return 'Metabolic';
  }
  if (lower.includes('tsh') || lower.includes('t3') || lower.includes('t4')) {
    return 'Thyroid';
  }
  if (lower.includes('urine') || lower.includes('ph') || lower.includes('protein')) {
    return 'Urine Analysis';
  }

  return 'Other';
}

function determineFlag(
  numericValue: number | null | undefined,
  refLow: number | null | undefined,
  refHigh: number | null | undefined
): Flag {
  if (numericValue == null) return null;
  if (refLow != null && numericValue < refLow) return 'Low';
  if (refHigh != null && numericValue > refHigh) return 'High';
  if (refLow != null || refHigh != null) return 'Normal';
  return null;
}

export async function normalizeTest(
  accountId: string,
  test: ExtractedTest
): Promise<NormalizationResult> {
  // 1. Check LOINC from extraction
  if (test.loinc_code && test.similarity_score && test.similarity_score >= LOINC_THRESHOLD) {
    return {
      matchTier: 'verified',
      matchColor: 'green',
      matchConfidence: test.similarity_score,
      loincCode: test.loinc_code,
      loincDisplayName: test.loinc_display_name ?? null,
      canonicalConceptId: null,
      canonicalTestKey: null,
      groupingKey: `LOINC:${test.loinc_code}`,
    };
  }

  // 2. Check user's custom mappings
  const userMapping = await mappingRepo.findMappingBySourceName(accountId, test.test_name);
  if (userMapping) {
    if (userMapping.target_loinc_code) {
      return {
        matchTier: 'verified',
        matchColor: 'green',
        matchConfidence: userMapping.confidence,
        loincCode: userMapping.target_loinc_code,
        loincDisplayName: null,
        canonicalConceptId: null,
        canonicalTestKey: null,
        groupingKey: `LOINC:${userMapping.target_loinc_code}`,
      };
    }
    if (userMapping.target_canonical_id) {
      return {
        matchTier: 'canonical',
        matchColor: 'blue',
        matchConfidence: userMapping.confidence,
        loincCode: null,
        loincDisplayName: null,
        canonicalConceptId: userMapping.target_canonical_id,
        canonicalTestKey: null,
        groupingKey: `CANON:${userMapping.target_canonical_id}`,
      };
    }
  }

  // 3. Check canonical mappings
  const canonical = findCanonicalMapping(test.test_name);
  if (canonical) {
    return {
      matchTier: 'canonical',
      matchColor: 'blue',
      matchConfidence: 0.9,
      loincCode: null,
      loincDisplayName: null,
      canonicalConceptId: null,
      canonicalTestKey: canonical.key,
      groupingKey: `CANON:${canonical.key}`,
    };
  }

  // 4. Check cached LOINC mapping
  const cachedLoinc = await mappingRepo.checkLoincMappingCache(test.test_name);
  if (cachedLoinc && cachedLoinc.similarity >= LOINC_THRESHOLD) {
    return {
      matchTier: 'verified',
      matchColor: 'green',
      matchConfidence: cachedLoinc.similarity,
      loincCode: cachedLoinc.mapped_loinc_num,
      loincDisplayName: cachedLoinc.mapped_name,
      canonicalConceptId: null,
      canonicalTestKey: null,
      groupingKey: `LOINC:${cachedLoinc.mapped_loinc_num}`,
    };
  }

  // 5. Fuzzy match with low confidence
  if (
    (test.similarity_score && test.similarity_score >= 0.5 && test.similarity_score < LOINC_THRESHOLD) ||
    (cachedLoinc && cachedLoinc.similarity >= 0.5 && cachedLoinc.similarity < LOINC_THRESHOLD)
  ) {
    return {
      matchTier: 'fuzzy',
      matchColor: 'yellow',
      matchConfidence: test.similarity_score ?? cachedLoinc?.similarity ?? null,
      loincCode: test.loinc_code ?? cachedLoinc?.mapped_loinc_num ?? null,
      loincDisplayName: test.loinc_display_name ?? cachedLoinc?.mapped_name ?? null,
      canonicalConceptId: null,
      canonicalTestKey: null,
      groupingKey: null, // No auto-grouping for fuzzy matches
    };
  }

  // 6. Unmatched
  return {
    matchTier: 'unmatched',
    matchColor: 'gray',
    matchConfidence: null,
    loincCode: null,
    loincDisplayName: null,
    canonicalConceptId: null,
    canonicalTestKey: null,
    groupingKey: `UNGROUPED:${normalizeTestName(test.test_name)}`,
  };
}

export async function processExtractedTests(
  accountId: string,
  reportId: string,
  patientProfileId: string,
  testDate: string | null,
  tests: ExtractedTest[]
): Promise<number> {
  const testResults: CreateTestResultDto[] = [];

  for (const test of tests) {
    const normalization = await normalizeTest(accountId, test);
    const category = categorizeTest(test.test_name);
    const flag = determineFlag(test.numeric_value, test.ref_low, test.ref_high);

    testResults.push({
      report_id: reportId,
      patient_profile_id: patientProfileId,
      test_name: test.test_name,
      test_category: category,
      result_value: test.result_value?.toString(),
      numeric_value: test.numeric_value ?? undefined,
      unit: test.unit ?? undefined,
      ref_low: test.ref_low ?? undefined,
      ref_high: test.ref_high ?? undefined,
      flag,
      test_date: testDate ?? undefined,
      match_tier: normalization.matchTier,
      match_confidence: normalization.matchConfidence ?? undefined,
      match_color: normalization.matchColor,
      loinc_code: normalization.loincCode ?? undefined,
      loinc_display_name: normalization.loincDisplayName ?? undefined,
      canonical_concept_id: normalization.canonicalConceptId ?? undefined,
      canonical_test_key: normalization.canonicalTestKey ?? undefined,
      grouping_key: normalization.groupingKey ?? undefined,
    });
  }

  return testResultRepo.bulkCreateTestResults(testResults);
}

// Response transformation
function toTestResultResponse(result: TestResult): TestResultResponse {
  return {
    id: result.id,
    reportId: result.report_id,
    patientProfileId: result.patient_profile_id,
    testName: result.test_name,
    testCategory: result.test_category,
    resultValue: result.result_value,
    numericValue: result.numeric_value,
    unit: result.unit,
    refLow: result.ref_low,
    refHigh: result.ref_high,
    flag: result.flag,
    testDate: result.test_date?.toISOString().split('T')[0] ?? null,
    matchTier: result.match_tier,
    matchConfidence: result.match_confidence,
    matchColor: result.match_color,
    loincCode: result.loinc_code,
    loincDisplayName: result.loinc_display_name,
    canonicalTestKey: result.canonical_test_key,
    groupingKey: result.grouping_key,
    createdAt: result.created_at.toISOString(),
  };
}

export async function getTestResultsByReportId(reportId: string): Promise<TestResultResponse[]> {
  const results = await testResultRepo.findTestResultsByReportId(reportId);
  return results.map(toTestResultResponse);
}

export async function getTestResultsByProfileId(profileId: string): Promise<TestResultResponse[]> {
  const results = await testResultRepo.findTestResultsByProfileId(profileId);
  return results.map(toTestResultResponse);
}

export async function getTestTrend(
  profileId: string,
  groupingKey: string
): Promise<TestResultResponse[]> {
  const results = await testResultRepo.findTestResultsByGroupingKey(profileId, groupingKey);
  return results.map(toTestResultResponse);
}
