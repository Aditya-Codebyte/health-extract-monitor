-- Health Monitor Database Schema
-- Run this migration to set up the new schema

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- For fuzzy text matching

-- ==================== ACCOUNTS ====================
CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  first_name VARCHAR(64),
  last_name VARCHAR(64),
  password_hash VARCHAR(255) NOT NULL,
  onboarding_complete BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_accounts_email ON accounts(email);

-- ==================== FAMILY GROUPS ====================
CREATE TABLE IF NOT EXISTS family_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  name VARCHAR(64),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_family_groups_account ON family_groups(account_id);

-- ==================== PATIENT PROFILES ====================
CREATE TABLE IF NOT EXISTS patient_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  family_group_id UUID REFERENCES family_groups(id) ON DELETE SET NULL,

  -- Explicit identity (user-provided)
  relation VARCHAR(32) NOT NULL,
  display_name VARCHAR(128),
  ordinal INTEGER DEFAULT 1,

  -- Demographics (optional but encouraged)
  date_of_birth DATE,
  approximate_age INTEGER,
  gender VARCHAR(16),

  -- Extra info
  phone VARCHAR(20),
  email VARCHAR(255),
  blood_group VARCHAR(8),
  allergies TEXT,
  emergency_contact TEXT,
  notes TEXT,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE (account_id, relation, ordinal)
);

CREATE INDEX IF NOT EXISTS idx_patient_profiles_account ON patient_profiles(account_id);
CREATE INDEX IF NOT EXISTS idx_patient_profiles_relation ON patient_profiles(account_id, relation);

-- ==================== PATIENT ALIASES ====================
CREATE TABLE IF NOT EXISTS patient_aliases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_profile_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
  alias_name VARCHAR(255) NOT NULL,
  source VARCHAR(32) DEFAULT 'extracted',
  confirmed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE (patient_profile_id, LOWER(alias_name))
);

CREATE INDEX IF NOT EXISTS idx_patient_aliases_profile ON patient_aliases(patient_profile_id);

-- ==================== REPORTS ====================
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_profile_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,

  -- Lab info (extracted)
  lab_name VARCHAR(255),
  lab_no VARCHAR(64),
  collection_date DATE,
  report_date DATE,

  -- File info
  original_filename VARCHAR(255),
  s3_key VARCHAR(512),

  -- Processing
  processing_state VARCHAR(32) DEFAULT 'pending',
  confidence NUMERIC(3,2),
  raw_json JSONB,

  -- Extracted name (for alias confirmation)
  extracted_patient_name VARCHAR(255),
  name_confirmed BOOLEAN DEFAULT FALSE,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_account ON reports(account_id);
CREATE INDEX IF NOT EXISTS idx_reports_profile ON reports(patient_profile_id);
CREATE INDEX IF NOT EXISTS idx_reports_state ON reports(processing_state);
CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at DESC);

-- ==================== CANONICAL CONCEPTS ====================
CREATE TABLE IF NOT EXISTS canonical_concepts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  concept_key VARCHAR(128) UNIQUE NOT NULL,
  display_name VARCHAR(255) NOT NULL,
  category VARCHAR(64),
  unit_hint VARCHAR(32),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== TEST RESULTS ====================
CREATE TABLE IF NOT EXISTS test_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  patient_profile_id UUID NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,

  -- Test identification
  test_name VARCHAR(255) NOT NULL,
  test_category VARCHAR(64),

  -- Values
  result_value VARCHAR(128),
  numeric_value NUMERIC,
  unit VARCHAR(32),
  ref_low NUMERIC,
  ref_high NUMERIC,
  flag VARCHAR(16),
  test_date DATE,

  -- Normalization (confidence tiers)
  match_tier VARCHAR(16) NOT NULL,
  match_confidence NUMERIC(4,3),
  match_color VARCHAR(16),

  -- LOINC mapping (Tier 1 - Green)
  loinc_code VARCHAR(32),
  loinc_display_name VARCHAR(255),

  -- Internal canonical mapping (Tier 2 - Blue)
  canonical_concept_id UUID REFERENCES canonical_concepts(id),
  canonical_test_key VARCHAR(128),

  -- Grouping key (for time-series)
  grouping_key VARCHAR(255),

  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_test_results_report ON test_results(report_id);
CREATE INDEX IF NOT EXISTS idx_test_results_profile ON test_results(patient_profile_id);
CREATE INDEX IF NOT EXISTS idx_test_results_grouping ON test_results(patient_profile_id, grouping_key);
CREATE INDEX IF NOT EXISTS idx_test_results_tier ON test_results(match_tier);

-- ==================== TEST NAME MAPPINGS ====================
CREATE TABLE IF NOT EXISTS test_name_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,

  -- Source test name
  source_test_name VARCHAR(255) NOT NULL,

  -- Target (one of these is set)
  target_loinc_code VARCHAR(32),
  target_canonical_id UUID REFERENCES canonical_concepts(id),

  -- Audit
  confirmed_by_user BOOLEAN DEFAULT FALSE,
  auto_matched BOOLEAN DEFAULT FALSE,
  confidence NUMERIC(4,3),
  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE (account_id, LOWER(source_test_name))
);

CREATE INDEX IF NOT EXISTS idx_test_name_mappings_account ON test_name_mappings(account_id);

-- ==================== UPLOADED FILES ====================
CREATE TABLE IF NOT EXISTS uploaded_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID REFERENCES reports(id) ON DELETE CASCADE,
  patient_profile_id UUID REFERENCES patient_profiles(id) ON DELETE CASCADE,
  filename VARCHAR(255) NOT NULL,
  s3_key VARCHAR(512) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_files_report ON uploaded_files(report_id);

-- ==================== LOINC REFERENCE DATA ====================
-- This table should be populated separately with LOINC data
CREATE TABLE IF NOT EXISTS loinc (
  loinc_num VARCHAR(32) PRIMARY KEY,
  component TEXT,
  shortname TEXT,
  long_common_name TEXT,
  display_name TEXT,
  relatednames2 TEXT,
  class TEXT,
  loinc_search_text TEXT
);

CREATE INDEX IF NOT EXISTS idx_loinc_component ON loinc USING gin (component gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_loinc_shortname ON loinc USING gin (shortname gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_loinc_display ON loinc USING gin (display_name gin_trgm_ops);

-- ==================== LOINC MAPPINGS CACHE ====================
CREATE TABLE IF NOT EXISTS loinc_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incoming_name TEXT NOT NULL,
  mapped_loinc_num VARCHAR(32),
  mapped_name TEXT,
  similarity NUMERIC(4,3),
  manual_review BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (LOWER(incoming_name))
);

CREATE INDEX IF NOT EXISTS idx_loinc_mappings_name ON loinc_mappings(LOWER(incoming_name));

-- ==================== SEED CANONICAL CONCEPTS ====================
INSERT INTO canonical_concepts (concept_key, display_name, category, unit_hint) VALUES
  ('CBC:HEMOGLOBIN', 'Hemoglobin', 'CBC', 'g/dL'),
  ('CBC:RBC', 'Red Blood Cell Count', 'CBC', 'million/mcL'),
  ('CBC:WBC', 'White Blood Cell Count', 'CBC', 'cells/mcL'),
  ('CBC:PLATELET', 'Platelet Count', 'CBC', 'cells/mcL'),
  ('CBC:HEMATOCRIT', 'Hematocrit', 'CBC', '%'),
  ('CBC:MCV', 'Mean Corpuscular Volume', 'CBC', 'fL'),
  ('CBC:MCH', 'Mean Corpuscular Hemoglobin', 'CBC', 'pg'),
  ('CBC:MCHC', 'Mean Corpuscular Hemoglobin Concentration', 'CBC', 'g/dL'),
  ('CBC:RDW', 'Red Cell Distribution Width', 'CBC', '%'),
  ('LIPID:TOTAL_CHOLESTEROL', 'Total Cholesterol', 'Lipid Profile', 'mg/dL'),
  ('LIPID:HDL', 'HDL Cholesterol', 'Lipid Profile', 'mg/dL'),
  ('LIPID:LDL', 'LDL Cholesterol', 'Lipid Profile', 'mg/dL'),
  ('LIPID:TRIGLYCERIDES', 'Triglycerides', 'Lipid Profile', 'mg/dL'),
  ('LIPID:VLDL', 'VLDL Cholesterol', 'Lipid Profile', 'mg/dL'),
  ('METABOLIC:GLUCOSE', 'Blood Glucose', 'Metabolic', 'mg/dL'),
  ('METABOLIC:FASTING_GLUCOSE', 'Fasting Blood Glucose', 'Metabolic', 'mg/dL'),
  ('METABOLIC:HBA1C', 'HbA1c', 'Metabolic', '%'),
  ('RENAL:CREATININE', 'Creatinine', 'Renal', 'mg/dL'),
  ('RENAL:UREA', 'Blood Urea', 'Renal', 'mg/dL'),
  ('RENAL:BUN', 'Blood Urea Nitrogen', 'Renal', 'mg/dL'),
  ('RENAL:URIC_ACID', 'Uric Acid', 'Renal', 'mg/dL'),
  ('LFT:SGOT', 'SGOT (AST)', 'LFT', 'U/L'),
  ('LFT:SGPT', 'SGPT (ALT)', 'LFT', 'U/L'),
  ('LFT:BILIRUBIN', 'Total Bilirubin', 'LFT', 'mg/dL'),
  ('LFT:ALP', 'Alkaline Phosphatase', 'LFT', 'U/L'),
  ('THYROID:TSH', 'TSH', 'Thyroid', 'mIU/L'),
  ('THYROID:T3', 'T3', 'Thyroid', 'ng/dL'),
  ('THYROID:T4', 'T4', 'Thyroid', 'mcg/dL')
ON CONFLICT (concept_key) DO NOTHING;

-- ==================== COMMENTS ====================
COMMENT ON TABLE accounts IS 'User accounts for authentication';
COMMENT ON TABLE patient_profiles IS 'Patient identities - the atomic unit for grouping medical data';
COMMENT ON TABLE patient_aliases IS 'Names seen in reports linked to patient profiles';
COMMENT ON TABLE reports IS 'Uploaded medical reports';
COMMENT ON TABLE test_results IS 'Individual test results with confidence tiers';
COMMENT ON TABLE canonical_concepts IS 'Internal standard test mappings';
COMMENT ON TABLE test_name_mappings IS 'User-confirmed test name mappings';
COMMENT ON COLUMN test_results.match_tier IS 'verified=LOINC match, canonical=internal match, fuzzy=low confidence, unmatched=no match';
COMMENT ON COLUMN test_results.match_color IS 'green=verified, blue=canonical, yellow=fuzzy, gray=unmatched';
