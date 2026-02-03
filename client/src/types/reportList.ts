import type { ProcessingState } from './report';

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
