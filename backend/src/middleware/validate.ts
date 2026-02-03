import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { sendError } from '../utils/response.js';

type ValidationTarget = 'body' | 'query' | 'params';

export function validate<T extends z.ZodSchema>(
  schema: T,
  target: ValidationTarget = 'body'
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      const issues = result.error.issues || [];
      const errorMessages = issues.map((issue: z.ZodIssue) => issue.message);

      sendError(res, `Validation failed: ${errorMessages.join(', ')}`, 400);
      return;
    }

    // Replace the target with parsed/transformed data
    req[target] = result.data;
    next();
  };
}

// Common validation schemas
export const uuidSchema = z.string().uuid('Invalid UUID format');

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const idParamSchema = z.object({
  id: uuidSchema,
});
