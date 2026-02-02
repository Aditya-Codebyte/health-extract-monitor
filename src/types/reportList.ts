export interface ReportListItem {
    id: string;
    patient_id: string;
    patients_nickname: string | null;
    relation: string | null;
    lab_name?: string;
    submitter_name?: string;
    original_filename?: string;
    processing_state?: string;
    collection_date?: string;
    report_date?: string;
    created_at?: string;
  }
  