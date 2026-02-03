import type { Request, Response, NextFunction } from 'express';
import * as authService from '../services/auth.js';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response.js';
import type { SignupInput, LoginInput } from '../validators/auth.js';

export async function signup(
  req: Request<unknown, unknown, SignupInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password, firstName, lastName } = req.body;
    const result = await authService.signup(email, password, firstName, lastName);
    sendCreated(res, result);
  } catch (error) {
    next(error);
  }
}

export async function login(
  req: Request<unknown, unknown, LoginInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    sendSuccess(res, result);
  } catch (error) {
    next(error);
  }
}

export async function deleteAccount(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    await authService.deleteAccount(userId);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}

export async function getMe(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const account = await authService.getAccount(userId);
    sendSuccess(res, account);
  } catch (error) {
    next(error);
  }
}
