import { formBody, request, ApiError } from '@/shared/api/client';
import type { LoginCredentials, TokenResponse } from '@/features/auth/types';
import { toUser, type UserDto } from '@/features/users/api/usersApi';
import type { User } from '@/features/users/types';
import type {
  ForgotPasswordResult,
  LoginCredentials,
  ResetPasswordResult,
  TokenResponse,
} from '@/features/auth/types';


const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8001';

export class PasswordExpiredError extends Error {
  readonly resetToken: string;

constructor(resetToken: string) {
  super('Mot de passe expiré');
  this.name = 'PasswordExpiredError';
  this.resetToken = resetToken;
}
 
interface ForgotPasswordDto {
  email: string;
}

interface ForgotPasswordResponseDto {
  message: string;
}

interface ResetPasswordDto {
  token: string;
  new_password: string;
}

interface ResetPasswordResponseDto {
  message: string;
  access_token: string;
  token_type: string;
}

function toForgotPasswordResult(
  dto: ForgotPasswordResponseDto,
): ForgotPasswordResult {
  return {
    message: dto.message,
  };
}

function toResetPasswordResult(
  dto: ResetPasswordResponseDto,
): ResetPasswordResult {
  return {
    message: dto.message,
    accessToken: dto.access_token,
    tokenType: dto.token_type,
  };
}

export async function login(
  credentials: LoginCredentials,
): Promise<TokenResponse> {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formBody({
      username: credentials.email,
      password: credentials.password,
    }),
  });
  const data: unknown = await response.json().catch(() => null);
  const detail =
    typeof data === 'object' && data !== null && 'detail' in data
      ? data.detail
      : null;
  if (
    response.status === 403 &&
    typeof detail === 'object' &&
    detail !== null &&
    'code' in detail &&
    detail.code === 'password_expired' &&
    'reset_token' in detail &&
    typeof detail.reset_token === 'string'
  ) {
    throw new PasswordExpiredError(detail.reset_token);
  }
  if (!response.ok) {
    const message =
      typeof detail === 'string' ? detail : 'Identifiants invalides';
    throw new ApiError(response.status, message);
  }
  return data as TokenResponse;
}

export async function requestPasswordReset(
  email: string,
): Promise<ForgotPasswordResult> {
  const payload: ForgotPasswordDto = { email };

  const response = await request<ForgotPasswordResponseDto>(
    '/api/auth/forgot-password',
    {
      method: 'POST',
      auth: false,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );

  return toForgotPasswordResult(response);
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<ResetPasswordResult> {
  const payload: ResetPasswordDto = {
    token,
    new_password: newPassword,
  };

  const response = await request<ResetPasswordResponseDto>(
    '/api/auth/reset-password',
    {
      method: 'POST',
      auth: false,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );

  return toResetPasswordResult(response);
}

export async function getMe(): Promise<User> {
  return toUser(await request<UserDto>('/me'));
}

export const authQueryKeys = {
  all: ['auth'] as const,
  session: ['auth', 'session'] as const,
};

export function requestPasswordReset(): Promise<{ message: string }> {
  return request('/api/me/password-reset', { method: 'POST' });
}

export function resetPassword(payload: { token: string; new_password: string }): Promise<TokenResponse & { message: string }> {
  return request('/api/auth/reset-password', {
    method: 'POST',
    auth: false,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export interface ManagerIdentity {
  id_user: number;
  first_name: string;
  last_name: string;
  email: string;
}

export function getMyManagers(): Promise<ManagerIdentity[]> {
  return request('/api/me/managers');
}
