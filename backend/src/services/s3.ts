import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { s3Client, s3Config } from '../config/aws.js';
import { v4 as uuidv4 } from 'uuid';

export interface UploadResult {
  key: string;
  bucket: string;
  location: string;
}

export async function uploadFile(
  file: Buffer,
  filename: string,
  contentType: string
): Promise<UploadResult> {
  // Generate unique key with date prefix for organization
  const date = new Date();
  const datePrefix = `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}`;
  const uniqueId = uuidv4();
  const extension = filename.split('.').pop() || 'bin';
  const key = `reports/${datePrefix}/${uniqueId}.${extension}`;

  const command = new PutObjectCommand({
    Bucket: s3Config.bucketName,
    Key: key,
    Body: file,
    ContentType: contentType,
    Metadata: {
      originalFilename: filename,
    },
  });

  await s3Client.send(command);

  return {
    key,
    bucket: s3Config.bucketName,
    location: `https://${s3Config.bucketName}.s3.${s3Config.region}.amazonaws.com/${key}`,
  };
}

export async function getPresignedViewUrl(
  key: string,
  expiresInSeconds = 3600
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: s3Config.bucketName,
    Key: key,
  });

  return getSignedUrl(s3Client, command, { expiresIn: expiresInSeconds });
}

export async function getPresignedDownloadUrl(
  key: string,
  filename: string,
  expiresInSeconds = 3600
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: s3Config.bucketName,
    Key: key,
    ResponseContentDisposition: `attachment; filename="${filename}"`,
  });

  return getSignedUrl(s3Client, command, { expiresIn: expiresInSeconds });
}

export async function deleteFile(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: s3Config.bucketName,
    Key: key,
  });

  await s3Client.send(command);
}

export function getContentType(filename: string): string {
  const ext = filename.toLowerCase().split('.').pop();
  const contentTypes: Record<string, string> = {
    pdf: 'application/pdf',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
  };
  return contentTypes[ext || ''] || 'application/octet-stream';
}
