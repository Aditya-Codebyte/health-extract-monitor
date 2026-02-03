export type MatchTier = 'verified' | 'canonical' | 'fuzzy' | 'unmatched';
export type MatchColor = 'green' | 'blue' | 'yellow' | 'gray';
export type Flag = 'High' | 'Low' | 'Normal' | null;

export interface TestResult {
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
