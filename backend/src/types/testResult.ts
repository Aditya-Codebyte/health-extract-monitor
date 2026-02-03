export type MatchTier = 'verified' | 'canonical' | 'fuzzy' | 'unmatched';
export type MatchColor = 'green' | 'blue' | 'yellow' | 'gray';
export type Flag = 'High' | 'Low' | 'Normal' | null;

export interface TestResult {
  id: string;
  report_id: string;
  patient_profile_id: string;
  test_name: string;
  test_category: string | null;
  result_value: string | null;
  numeric_value: number | null;
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
  flag: Flag;
  test_date: Date | null;
  match_tier: MatchTier;
  match_confidence: number | null;
  match_color: MatchColor;
  loinc_code: string | null;
  loinc_display_name: string | null;
  canonical_concept_id: string | null;
  canonical_test_key: string | null;
  grouping_key: string | null;
  created_at: Date;
}

export interface CreateTestResultDto {
  report_id: string;
  patient_profile_id: string;
  test_name: string;
  test_category?: string;
  result_value?: string;
  numeric_value?: number;
  unit?: string;
  ref_low?: number;
  ref_high?: number;
  flag?: Flag;
  test_date?: string;
  match_tier: MatchTier;
  match_confidence?: number;
  match_color: MatchColor;
  loinc_code?: string;
  loinc_display_name?: string;
  canonical_concept_id?: string;
  canonical_test_key?: string;
  grouping_key?: string;
}

export interface TestResultResponse {
  id: string;
  reportId: string;
  patientProfileId: string;
  testName: string;
  testCategory: string | null;
  resultValue: string | null;
  numericValue: number | null;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  flag: Flag;
  testDate: string | null;
  matchTier: MatchTier;
  matchConfidence: number | null;
  matchColor: MatchColor;
  loincCode: string | null;
  loincDisplayName: string | null;
  canonicalTestKey: string | null;
  groupingKey: string | null;
  createdAt: string;
}

export interface CanonicalConcept {
  id: string;
  concept_key: string;
  display_name: string;
  category: string | null;
  unit_hint: string | null;
  created_at: Date;
}
