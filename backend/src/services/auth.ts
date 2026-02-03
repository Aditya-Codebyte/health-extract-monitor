import * as accountRepo from '../repositories/account.js';
import { hashPassword, verifyPassword, isPasswordHashed } from '../utils/password.js';
import { generateToken } from '../utils/jwt.js';
import { ConflictError, UnauthorizedError } from '../middleware/error.js';
import type { AuthResponse, AccountResponse, Account } from '../types/index.js';

function toAccountResponse(account: Account): AccountResponse {
  return {
    id: account.id,
    email: account.email,
    firstName: account.first_name,
    lastName: account.last_name,
    onboardingComplete: account.onboarding_complete,
  };
}

export async function signup(
  email: string,
  password: string,
  firstName?: string,
  lastName?: string
): Promise<AuthResponse> {
  // Check if user already exists
  const exists = await accountRepo.accountExists(email);
  if (exists) {
    throw new ConflictError('An account with this email already exists');
  }

  // Hash password
  const passwordHash = await hashPassword(password);

  // Create account
  const account = await accountRepo.createAccount({
    email,
    password: password, // This is ignored, we use password_hash
    password_hash: passwordHash,
    first_name: firstName,
    last_name: lastName,
  });

  // Generate token
  const token = generateToken(account.id, account.email);

  return {
    token,
    user: toAccountResponse(account),
  };
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  // Find user
  const account = await accountRepo.findAccountByEmail(email);
  if (!account) {
    throw new UnauthorizedError('Invalid credentials');
  }

  // Check password
  let isValid: boolean;

  if (isPasswordHashed(account.password_hash)) {
    // Normal bcrypt comparison
    isValid = await verifyPassword(password, account.password_hash);
  } else {
    // Legacy plaintext comparison + automatic upgrade
    isValid = password === account.password_hash;
    if (isValid) {
      // Upgrade password to bcrypt
      const hashedPassword = await hashPassword(password);
      await accountRepo.updateAccountPassword(account.id, hashedPassword);
      console.log(`Upgraded password hash for user ${account.id}`);
    }
  }

  if (!isValid) {
    throw new UnauthorizedError('Invalid credentials');
  }

  // Generate token
  const token = generateToken(account.id, account.email);

  return {
    token,
    user: toAccountResponse(account),
  };
}

export async function deleteAccount(accountId: string): Promise<void> {
  const deleted = await accountRepo.deleteAccount(accountId);
  if (!deleted) {
    throw new UnauthorizedError('Account not found');
  }
}

export async function getAccount(accountId: string): Promise<AccountResponse | null> {
  const account = await accountRepo.findAccountById(accountId);
  return account ? toAccountResponse(account) : null;
}
