import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import { CookieOptions, Response } from 'express';

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class CookieService {
  constructor(private readonly config: ConfigService) {}

  setSession(response: Response, tokens: SessionTokens): string {
    const csrfToken = randomBytes(32).toString('base64url');
    response.cookie('rentease_access', tokens.accessToken, {
      ...this.baseOptions(),
      httpOnly: true,
      maxAge:
        this.config.getOrThrow<number>('ACCESS_TOKEN_TTL_SECONDS') * 1_000,
      path: '/',
    });
    response.cookie('rentease_refresh', tokens.refreshToken, {
      ...this.baseOptions(),
      httpOnly: true,
      maxAge:
        this.config.getOrThrow<number>('REFRESH_TOKEN_TTL_SECONDS') * 1_000,
      path: '/api/auth',
    });
    this.setCsrf(response, csrfToken);
    return csrfToken;
  }

  setCsrf(response: Response, token?: string): string {
    const csrfToken = token ?? randomBytes(32).toString('base64url');
    response.cookie('rentease_csrf', csrfToken, {
      ...this.baseOptions(),
      httpOnly: false,
      maxAge:
        this.config.getOrThrow<number>('REFRESH_TOKEN_TTL_SECONDS') * 1_000,
      path: '/',
    });
    return csrfToken;
  }

  clearSession(response: Response): void {
    const base = this.baseOptions();
    response.clearCookie('rentease_access', { ...base, path: '/' });
    response.clearCookie('rentease_refresh', {
      ...base,
      path: '/api/auth',
    });
    response.clearCookie('rentease_csrf', { ...base, path: '/' });
  }

  private baseOptions(): CookieOptions {
    const domain = this.config.get<string>('COOKIE_DOMAIN') || undefined;
    return {
      domain,
      sameSite: 'lax',
      secure: this.config.getOrThrow<boolean>('COOKIE_SECURE'),
    };
  }
}
