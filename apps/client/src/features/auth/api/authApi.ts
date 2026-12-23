import { formBody, request } from '@/shared/api/client';
import type {
  ForgotPasswordResult,
  LoginCredentials,
  ResetPasswordResult,
  TokenResponse,
} from '@/features/auth/types';
import { toUser, type UserDto } from '@/features/users/api/usersApi';
import type { User } from '@/features/users/types';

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
  return request<TokenResponse>('/api/auth/login', {
    method: 'POST',
    auth: false,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formBody({
      username: credentials.email,
      password: credentials.password,
    }),
  });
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
  return toUser(await request<UserDto>('/api/auth/me'));
}

export const authQueryKeys = {
  all: ['auth'] as const,
  session: ['auth', 'session'] as const,
};
