import { z } from 'zod';

export const uploadReportSchema = z.object({
  patientProfileId: z.string().uuid('Invalid patient profile ID'),
});

// Helper to coerce string/number to number, allowing null
const coerceNumber = z.preprocess((val: unknown) => {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const parsed = parseFloat(val);
    return isNaN(parsed) ? null : parsed;
  }
  return null;
}, z.number().nullable().optional());

export const extractionCallbackSchema = z.object({
  report_id: z.string().uuid(),
  patient_profile_id: z.string().uuid(),
  status: z.enum(['success', 'error']),
  extracted_patient_name: z.string().nullable().optional(),
  lab: z
    .object({
      lab_name: z.string().nullable().optional(),
      lab_no: z.string().nullable().optional(),
      collection_date: z.string().nullable().optional(),
      report_date: z.string().nullable().optional(),
    })
    .optional(),
  tests: z
    .array(
      z.object({
        test_name: z.string(),
        result_value: z.union([z.string(), z.number()]).nullable().optional(),
        numeric_value: coerceNumber,
        unit: z.string().nullable().optional(),
        ref_low: coerceNumber,
        ref_high: coerceNumber,
        loinc_code: z.string().nullable().optional(),
        loinc_display_name: z.string().nullable().optional(),
        similarity_score: coerceNumber,
      })
    )
    .optional(),
  confidence: z.number().optional(),
  raw_json: z.record(z.string(), z.unknown()).optional(),
  error: z.string().optional(),
});

export type UploadReportInput = z.infer<typeof uploadReportSchema>;
export type ExtractionCallbackInput = z.infer<typeof extractionCallbackSchema>;
