export type ProcessingState = 'pending' | 'processing' | 'success' | 'error';

export interface Report {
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
