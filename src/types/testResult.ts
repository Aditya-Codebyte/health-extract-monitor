export interface TestResult {
    id: string;
    report_id: string;
    patient_id: string;
  
    test_name: string;
    test_category: string | null;
  
    result_value: string | number | null;
    numeric_value: number | null;
    unit: string | null;
  
    ref_low: number | null;
    ref_high: number | null;
    flag: string | null;
  
    test_date: string | null;
  
    loinc_code: string | null;
    original_name: string | null;
    standard_test_name: string | null;
    similarity_score: number | null;
  
    group_key: string | null;
    match_type: string | null;
    match_confidence: number | null;
    match_color: string | null;
    canonical_test_key: string | null;
  
    created_at?: string;
  }
  