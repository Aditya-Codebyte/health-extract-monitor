export interface Report {
    id: string;
    patient_id: string;
    submitter_name?: string;
    patients_nickname?: string;
    lab_name?: string;
    lab_no?: string;
    collection_date?: string;
    report_date?: string;
    original_filename?: string;
    processing_state?: string;
    confidence?: number;
    created_at?: string;
  }
  