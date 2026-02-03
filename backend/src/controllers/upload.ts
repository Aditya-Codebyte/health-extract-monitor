import type { Request, Response, NextFunction } from 'express';
import * as reportService from '../services/report.js';
import * as s3Service from '../services/s3.js';
import * as n8nService from '../services/n8n.js';
import * as profileRepo from '../repositories/patientProfile.js';
import * as reportRepo from '../repositories/report.js';
import * as testNormService from '../services/testNormalization.js';
import { sendSuccess, sendCreated } from '../utils/response.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../middleware/error.js';
import { env } from '../config/env.js';
import type { ExtractionCallbackInput } from '../validators/report.js';

interface UploadResult {
  reportId: string;
  filename: string;
  status: 'processing' | 'error';
  error?: string;
}

export async function uploadReports(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const patientProfileId = req.body.patientProfileId as string;

    if (!patientProfileId) {
      throw new ValidationError('patientProfileId is required');
    }

    // Verify profile belongs to user
    const belongs = await profileRepo.profileBelongsToAccount(patientProfileId, accountId);
    if (!belongs) {
      throw new ForbiddenError('Patient profile does not belong to this account');
    }

    // Get uploaded files
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      throw new ValidationError('At least one file is required');
    }

    if (files.length > 3) {
      throw new ValidationError('Maximum 3 files allowed per upload');
    }

    // Build callback URL once
    const callbackUrl = n8nService.buildCallbackUrl(
      env.isDevelopment
        ? `http://localhost:${env.port}`
        : req.protocol + '://' + req.get('host')
    );

    // Process all files in parallel
    const uploadPromises = files.map(async (file): Promise<UploadResult> => {
      try {
        // Upload to S3
        const contentType = s3Service.getContentType(file.originalname);
        const uploadResult = await s3Service.uploadFile(file.buffer, file.originalname, contentType);

        // Create report record
        const report = await reportService.createReport(
          accountId,
          patientProfileId,
          file.originalname,
          uploadResult.key
        );

        // Set state to processing BEFORE triggering extraction
        await reportRepo.updateReportState(report.id, 'processing');

        // Trigger n8n extraction (don't await - let it run in background)
        n8nService.triggerExtraction(file.buffer, {
          filename: file.originalname,
          patientProfileId,
          reportId: report.id,
          accountId,
          callbackUrl,
        }).catch((error) => {
          console.error(`Failed to trigger extraction for ${file.originalname}:`, error);
          reportRepo.updateReportState(report.id, 'error');
        });

        return {
          reportId: report.id,
          filename: file.originalname,
          status: 'processing',
        };
      } catch (error) {
        console.error(`Failed to process file ${file.originalname}:`, error);
        return {
          reportId: '',
          filename: file.originalname,
          status: 'error',
          error: error instanceof Error ? error.message : 'Upload failed',
        };
      }
    });

    const results = await Promise.all(uploadPromises);

    sendCreated(res, {
      patientProfileId,
      reports: results,
    });
  } catch (error) {
    next(error);
  }
}

export async function getViewUrl(
  req: Request<{ reportId: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { reportId } = req.params;

    const url = await reportService.getReportViewUrl(accountId, reportId);
    sendSuccess(res, { url });
  } catch (error) {
    next(error);
  }
}

// Internal callback from n8n
export async function handleExtractionCallback(
  req: Request<unknown, unknown, ExtractionCallbackInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const {
      report_id,
      patient_profile_id,
      status,
      extracted_patient_name,
      lab,
      tests,
      confidence,
      raw_json,
      error,
    } = req.body;

    // Get report to verify it exists and get account_id
    const report = await reportRepo.findReportById(report_id);
    if (!report) {
      throw new NotFoundError('Report not found');
    }

    if (status === 'error') {
      await reportRepo.updateReportState(report_id, 'error');
      sendSuccess(res, { status: 'error', message: error || 'Extraction failed' });
      return;
    }

    // Update report with extracted data
    await reportService.updateReportFromExtraction(report_id, {
      labName: lab?.lab_name,
      labNo: lab?.lab_no,
      collectionDate: lab?.collection_date,
      reportDate: lab?.report_date,
      confidence,
      rawJson: raw_json,
      extractedPatientName: extracted_patient_name,
      processingState: 'success',
    });

    // Check if extracted name differs from profile name - create unconfirmed alias
    if (extracted_patient_name) {
      const profile = await profileRepo.findPatientProfileById(patient_profile_id);
      if (profile && profile.display_name !== extracted_patient_name) {
        await profileRepo.createAlias(
          patient_profile_id,
          extracted_patient_name,
          'extracted',
          false
        );
      }
    }

    // Process and insert test results with normalization
    const testsInserted = tests
      ? await testNormService.processExtractedTests(
          report.account_id,
          report_id,
          patient_profile_id,
          lab?.collection_date || lab?.report_date || null,
          tests.map((t) => ({
            test_name: t.test_name,
            result_value: t.result_value,
            numeric_value: t.numeric_value,
            unit: t.unit,
            ref_low: t.ref_low,
            ref_high: t.ref_high,
            loinc_code: t.loinc_code,
            loinc_display_name: t.loinc_display_name,
            similarity_score: t.similarity_score,
          }))
        )
      : 0;

    sendSuccess(res, {
      status: 'success',
      reportId: report_id,
      testsInserted,
    });
  } catch (error) {
    next(error);
  }
}
