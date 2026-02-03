import { pool } from '../config/database.js';
import type { Account, CreateAccountDto } from '../types/index.js';

export async function findAccountByEmail(email: string): Promise<Account | null> {
  const result = await pool.query<Account>(
    `SELECT id, email, first_name, last_name, password_hash, onboarding_complete, created_at, updated_at
     FROM accounts
     WHERE email = $1`,
    [email.toLowerCase()]
  );
  return result.rows[0] || null;
}

export async function findAccountById(id: string): Promise<Account | null> {
  const result = await pool.query<Account>(
    `SELECT id, email, first_name, last_name, password_hash, onboarding_complete, created_at, updated_at
     FROM accounts
     WHERE id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

export async function createAccount(data: CreateAccountDto & { password_hash: string }): Promise<Account> {
  const result = await pool.query<Account>(
    `INSERT INTO accounts (email, first_name, last_name, password_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING id, email, first_name, last_name, password_hash, onboarding_complete, created_at, updated_at`,
    [data.email.toLowerCase(), data.first_name || null, data.last_name || null, data.password_hash]
  );
  return result.rows[0];
}

export async function updateAccountPassword(id: string, passwordHash: string): Promise<void> {
  await pool.query(
    `UPDATE accounts SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
    [passwordHash, id]
  );
}

export async function markOnboardingComplete(id: string): Promise<void> {
  await pool.query(
    `UPDATE accounts SET onboarding_complete = true, updated_at = NOW() WHERE id = $1`,
    [id]
  );
}

export async function deleteAccount(id: string): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM accounts WHERE id = $1`,
    [id]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function accountExists(email: string): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1 FROM accounts WHERE email = $1`,
    [email.toLowerCase()]
  );
  return result.rowCount !== null && result.rowCount > 0;
}
