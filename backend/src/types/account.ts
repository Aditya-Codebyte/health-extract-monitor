export interface Account {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  password_hash: string;
  onboarding_complete: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateAccountDto {
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
}

export interface AccountResponse {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  onboardingComplete: boolean;
}

export interface AuthResponse {
  token: string;
  user: AccountResponse;
}

export interface JwtPayload {
  userId: string;
  email: string;
  iat?: number;
  exp?: number;
}
