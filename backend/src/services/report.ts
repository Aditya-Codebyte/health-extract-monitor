import * as reportRepo from '../repositories/report.js';
import * as profileRepo from '../repositories/patientProfile.js';
import * as s3Service from './s3.js';
import { NotFoundError, ForbiddenError } from '../middleware/error.js';
import type { Report, ReportResponse, ReportListItem, ProcessingState } from '../types/index.js';

function toReportResponse(report: Report): ReportResponse {
  return {
    id: report.id,
    patientProfileId: report.patient_profile_id,
    labName: report.lab_name,
    labNo: report.lab_no,
    collectionDate: report.collection_date?.toISOString().split('T')[0] ?? null,
    reportDate: report.report_date?.toISOString().split('T')[0] ?? null,
    originalFilename: report.original_filename,
    processingState: report.processing_state,
    confidence: report.confidence,
    extractedPatientName: report.extracted_patient_name,
    nameConfirmed: report.name_confirmed,
    createdAt: report.created_at.toISOString(),
  };
}

export async function getReports(accountId: string): Promise<ReportListItem[]> {
  const reports = await reportRepo.findReportsWithProfiles(accountId);

  return reports.map((r) => ({
    id: r.id,
    patientProfileId: r.patient_profile_id,
    profileDisplayName: r.profile_display_name,
    profileRelation: r.profile_relation,
    labName: r.lab_name,
    originalFilename: r.original_filename,
    processingState: r.processing_state,
    collectionDate: r.collection_date?.toISOString().split('T')[0] ?? null,
    reportDate: r.report_date?.toISOString().split('T')[0] ?? null,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function getReport(
  accountId: string,
  reportId: string
): Promise<ReportResponse> {
  const report = await reportRepo.findReportById(reportId);
  if (!report) {
    throw new NotFoundError('Report not found');
  }

  if (report.account_id !== accountId) {
    throw new ForbiddenError('Access denied');
  }

  return toReportResponse(report);
}

export async function createReport(
  accountId: string,
  patientProfileId: string,
  filename: string,
  s3Key: string
): Promise<ReportResponse> {
  // Verify profile belongs to account
  const belongs = await profileRepo.profileBelongsToAccount(patientProfileId, accountId);
  if (!belongs) {
    throw new ForbiddenError('Patient profile does not belong to this account');
  }

  const report = await reportRepo.createReport(accountId, {
    patient_profile_id: patientProfileId,
    original_filename: filename,
    s3_key: s3Key,
  });

  // Create uploaded file record
  await reportRepo.createUploadedFile(filename, s3Key, report.id, patientProfileId);

  return toReportResponse(report);
}

export async function updateReportFromExtraction(
  reportId: string,
  data: {
    labName?: string | null;
    labNo?: string | null;
    collectionDate?: string | null;
    reportDate?: string | null;
    confidence?: number;
    rawJson?: Record<string, unknown>;
    extractedPatientName?: string | null;
    processingState: ProcessingState;
  }
): Promise<ReportResponse> {
  const report = await reportRepo.updateReport(reportId, {
    lab_name: data.labName ?? undefined,
    lab_no: data.labNo ?? undefined,
    collection_date: data.collectionDate ?? undefined,
    report_date: data.reportDate ?? undefined,
    confidence: data.confidence,
    raw_json: data.rawJson,
    extracted_patient_name: data.extractedPatientName ?? undefined,
    processing_state: data.processingState,
  });

  if (!report) {
    throw new NotFoundError('Report not found');
  }

  return toReportResponse(report);
}

export async function deleteReport(accountId: string, reportId: string): Promise<void> {
  const report = await reportRepo.findReportById(reportId);
  if (!report) {
    throw new NotFoundError('Report not found');
  }

  if (report.account_id !== accountId) {
    throw new ForbiddenError('Access denied');
  }

  // Delete S3 file if exists
  if (report.s3_key) {
    try {
      await s3Service.deleteFile(report.s3_key);
    } catch (error) {
      console.error('Failed to delete S3 file:', error);
      // Continue with deletion even if S3 fails
    }
  }

  // Delete report (cascades to test_results)
  await reportRepo.deleteReport(reportId);
}

export async function getReportViewUrl(
  accountId: string,
  reportId: string
): Promise<string> {
  const report = await reportRepo.findReportById(reportId);
  if (!report) {
    throw new NotFoundError('Report not found');
  }

  if (report.account_id !== accountId) {
    throw new ForbiddenError('Access denied');
  }

  if (!report.s3_key) {
    throw new NotFoundError('Report file not found');
  }

  return s3Service.getPresignedViewUrl(report.s3_key);
}

export async function confirmReportName(
  accountId: string,
  reportId: string
): Promise<void> {
  const report = await reportRepo.findReportById(reportId);
  if (!report) {
    throw new NotFoundError('Report not found');
  }

  if (report.account_id !== accountId) {
    throw new ForbiddenError('Access denied');
  }

  if (!report.extracted_patient_name) {
    throw new NotFoundError('No extracted name to confirm');
  }

  // Create confirmed alias
  await profileRepo.createAlias(
    report.patient_profile_id,
    report.extracted_patient_name,
    'extracted',
    true
  );

  // Mark as confirmed
  await reportRepo.updateReport(reportId, { name_confirmed: true });
}
