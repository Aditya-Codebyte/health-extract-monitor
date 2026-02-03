import { env } from '../config/env.js';
import { AppError } from '../middleware/error.js';

// Map file extensions to MIME types
function getMimeType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    pdf: 'application/pdf',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    tiff: 'image/tiff',
    tif: 'image/tiff',
    bmp: 'image/bmp',
  };
  return mimeTypes[ext || ''] || 'application/octet-stream';
}

export interface ExtractionMetadata {
  filename: string;
  patientProfileId: string;
  reportId: string;
  accountId: string;
  callbackUrl: string;
}

export interface ExtractionTriggerResponse {
  status: 'processing' | 'error';
  message?: string;
}

export async function triggerExtraction(
  fileBuffer: Buffer,
  metadata: ExtractionMetadata
): Promise<ExtractionTriggerResponse> {
  const formData = new FormData();

  // Create a Blob from the buffer with correct MIME type
  const uint8Array = new Uint8Array(fileBuffer);
  const mimeType = getMimeType(metadata.filename);
  const blob = new Blob([uint8Array], { type: mimeType });
  formData.append('Enter_report', blob, metadata.filename);

  // Add metadata
  formData.append('patient_profile_id', metadata.patientProfileId);
  formData.append('report_id', metadata.reportId);
  formData.append('account_id', metadata.accountId);
  formData.append('callback_url', metadata.callbackUrl);

  try {
    const response = await fetch(env.n8n.extractionWebhookUrl, {
      method: 'POST',
      body: formData,
      headers: env.n8n.apiKey
        ? { 'X-API-Key': env.n8n.apiKey }
        : undefined,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('n8n extraction trigger failed:', errorText);
      throw new AppError(`Extraction service error: ${response.status}`, 502);
    }

    // n8n may return immediately (async processing) or wait for completion
    const result = (await response.json()) as { message?: string };

    return {
      status: 'processing',
      message: result.message || 'Extraction started',
    };
  } catch (error) {
    if (error instanceof AppError) throw error;

    console.error('Failed to trigger n8n extraction:', error);
    throw new AppError('Failed to start extraction process', 502);
  }
}

// Helper to build callback URL
export function buildCallbackUrl(baseUrl: string): string {
  return `${baseUrl}/api/internal/extraction-complete`;
}
