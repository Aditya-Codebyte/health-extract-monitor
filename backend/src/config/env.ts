import { config } from 'dotenv';
import { z } from 'zod';

config();

const envSchema = z.object({
  // Server
  PORT: z.string().default('3001'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  API_BASE_PATH: z.string().default(''),

  // Database
  DATABASE_URL: z.string(),
  DB_POOL_MIN: z.string().default('2'),
  DB_POOL_MAX: z.string().default('10'),

  // AWS
  AWS_REGION: z.string().default('us-east-1'),
  AWS_ACCESS_KEY_ID: z.string(),
  AWS_SECRET_ACCESS_KEY: z.string(),
  S3_BUCKET_NAME: z.string(),

  // JWT
  JWT_SECRET: z.string(),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // n8n
  N8N_BASE_URL: z.string(),
  N8N_EXTRACTION_WEBHOOK_URL: z.string(),
  N8N_API_KEY: z.string().optional(),

  // CORS
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),

  // Internal API Key
  INTERNAL_API_KEY: z.string(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  console.error(parsed.error.format());
  process.exit(1);
}

export const env = {
  port: parseInt(parsed.data.PORT, 10),
  nodeEnv: parsed.data.NODE_ENV,
  isProduction: parsed.data.NODE_ENV === 'production',
  isDevelopment: parsed.data.NODE_ENV === 'development',
  apiBasePath: parsed.data.API_BASE_PATH,

  database: {
    url: parsed.data.DATABASE_URL,
    poolMin: parseInt(parsed.data.DB_POOL_MIN, 10),
    poolMax: parseInt(parsed.data.DB_POOL_MAX, 10),
  },

  aws: {
    region: parsed.data.AWS_REGION,
    accessKeyId: parsed.data.AWS_ACCESS_KEY_ID,
    secretAccessKey: parsed.data.AWS_SECRET_ACCESS_KEY,
    s3BucketName: parsed.data.S3_BUCKET_NAME,
  },

  jwt: {
    secret: parsed.data.JWT_SECRET,
    expiresIn: parsed.data.JWT_EXPIRES_IN,
  },

  n8n: {
    baseUrl: parsed.data.N8N_BASE_URL,
    extractionWebhookUrl: parsed.data.N8N_EXTRACTION_WEBHOOK_URL,
    apiKey: parsed.data.N8N_API_KEY,
  },

  cors: {
    allowedOrigins: parsed.data.ALLOWED_ORIGINS.split(',').map(s => s.trim()),
  },

  internalApiKey: parsed.data.INTERNAL_API_KEY,
};
