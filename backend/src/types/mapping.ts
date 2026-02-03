export interface TestNameMapping {
  id: string;
  account_id: string;
  source_test_name: string;
  target_loinc_code: string | null;
  target_canonical_id: string | null;
  confirmed_by_user: boolean;
  auto_matched: boolean;
  confidence: number | null;
  created_at: Date;
}

export interface CreateTestNameMappingDto {
  source_test_name: string;
  target_loinc_code?: string;
  target_canonical_id?: string;
  confirmed_by_user?: boolean;
  auto_matched?: boolean;
  confidence?: number;
}

export interface TestNameMappingResponse {
  id: string;
  sourceTestName: string;
  targetLoincCode: string | null;
  targetCanonicalId: string | null;
  confirmedByUser: boolean;
  autoMatched: boolean;
  confidence: number | null;
  createdAt: string;
}

export interface FuzzySuggestion {
  sourceTestName: string;
  suggestedLoincCode: string | null;
  suggestedLoincName: string | null;
  suggestedCanonicalKey: string | null;
  suggestedCanonicalName: string | null;
  confidence: number;
}
