import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';

const app = express();

// CORS
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, Postman, etc.)
      if (!origin) return callback(null, true);

      if (env.cors.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      // In development, allow localhost with any port
      if (env.isDevelopment && origin.startsWith('http://localhost')) {
        return callback(null, true);
      }

      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Base path for deployment (matches Caddy reverse proxy path)
// Production: /health-report-extractor, Development: empty string
const BASE_PATH = env.apiBasePath;

// Health check
app.get(`${BASE_PATH}/api/health`, (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use(`${BASE_PATH}/api`, routes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
