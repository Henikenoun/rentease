import { UserRole } from '@prisma/client';

export interface AuthPrincipal {
  userId: string;
  organizationId: string;
  role: UserRole;
  email: string;
}

export interface JwtAccessPayload {
  sub: string;
  org: string;
  role: UserRole;
  email: string;
  type: 'access';
}

export interface JwtRefreshPayload {
  sub: string;
  org: string;
  sid: string;
  family: string;
  type: 'refresh';
  exp: number;
}
