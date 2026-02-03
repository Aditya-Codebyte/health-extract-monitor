import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt.js';
import { sendUnauthorized } from '../utils/response.js';
import { env } from '../config/env.js';
import type { JwtPayload } from '../types/index.js';

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendUnauthorized(res, 'Missing or invalid authorization header');
    return;
  }

  const token = authHeader.slice(7);

  try {
    const payload = verifyToken(token);
    req.user = payload;
    next();
  } catch (error) {
    if (error instanceof Error && error.name === 'TokenExpiredError') {
      sendUnauthorized(res, 'Token expired');
      return;
    }
    sendUnauthorized(res, 'Invalid token');
  }
}

// Middleware for internal API calls (from n8n)
export function internalApiKeyMiddleware(req: Request, res: Response, next: NextFunction): void {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey || apiKey !== env.internalApiKey) {
    sendUnauthorized(res, 'Invalid API key');
    return;
  }

  next();
}
