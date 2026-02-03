export type ProcessingState = 'pending' | 'processing' | 'success' | 'error';

export interface Report {
  id: string;
  patient_profile_id: string;
  account_id: string;
  lab_name: string | null;
  lab_no: string | null;
  collection_date: Date | null;
  report_date: Date | null;
  original_filename: string | null;
  s3_key: string | null;
  processing_state: ProcessingState;
  confidence: number | null;
  raw_json: Record<string, unknown> | null;
  extracted_patient_name: string | null;
  name_confirmed: boolean;
  created_at: Date;
}

export interface CreateReportDto {
  patient_profile_id: string;
  original_filename: string;
  s3_key: string;
}

export interface UpdateReportDto {
  lab_name?: string;
  lab_no?: string;
  collection_date?: string;
  report_date?: string;
  processing_state?: ProcessingState;
  confidence?: number;
  raw_json?: Record<string, unknown>;
  extracted_patient_name?: string;
  name_confirmed?: boolean;
}

export interface ReportResponse {
  id: string;
  patientProfileId: string;
  labName: string | null;
  labNo: string | null;
  collectionDate: string | null;
  reportDate: string | null;
  originalFilename: string | null;
  processingState: ProcessingState;
  confidence: number | null;
  extractedPatientName: string | null;
  nameConfirmed: boolean;
  createdAt: string;
}

export interface ReportListItem {
  id: string;
  patientProfileId: string;
  profileDisplayName: string | null;
  profileRelation: string;
  labName: string | null;
  originalFilename: string | null;
  processingState: ProcessingState;
  collectionDate: string | null;
  reportDate: string | null;
  createdAt: string;
}

export interface UploadedFile {
  id: string;
  report_id: string | null;
  patient_profile_id: string | null;
  filename: string;
  s3_key: string;
  created_at: Date;
}
