-- Migration to fix uploaded_files table schema
-- This renames patient_id to patient_profile_id and updates foreign key constraint

BEGIN;

-- Step 1: Drop the old foreign key constraint
ALTER TABLE uploaded_files 
DROP CONSTRAINT IF EXISTS uploaded_files_patient_id_fkey;

-- Step 2: Set any orphaned patient_id values to NULL
-- (these reference patients that don't exist in patient_profiles)
UPDATE uploaded_files 
SET patient_id = NULL 
WHERE patient_id IS NOT NULL 
  AND NOT EXISTS (
    SELECT 1 FROM patient_profiles WHERE id = uploaded_files.patient_id
  );

-- Step 3: Rename the column
ALTER TABLE uploaded_files 
RENAME COLUMN patient_id TO patient_profile_id;

-- Step 4: Add the new foreign key constraint to patient_profiles
ALTER TABLE uploaded_files 
ADD CONSTRAINT uploaded_files_patient_profile_id_fkey 
FOREIGN KEY (patient_profile_id) REFERENCES patient_profiles(id) ON DELETE CASCADE;

COMMIT;
