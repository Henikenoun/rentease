import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  JwtAccessPayload,
  JwtRefreshPayload,
} from '../../common/security/auth-principal';
import { LoginDto } from './dto/login.dto';

interface SessionMetadata {
  ipAddress?: string;
  userAgent?: string;
}

interface SafeUser {
  id: string;
  organizationId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
}

export interface AuthResult {
  tokens: { accessToken: string; refreshToken: string };
  user: SafeUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async me(organizationId: string, userId: string): Promise<SafeUser> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, organizationId, isActive: true },
      select: {
        id: true,
        organizationId: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException();
    }
    return user;
  }

  async login(dto: LoginDto, metadata: SessionMetadata): Promise<AuthResult> {
    const organization = await this.prisma.organization.findUnique({
      where: { slug: dto.organizationSlug.toLowerCase() },
      select: { id: true },
    });
    const user = organization
      ? await this.prisma.user.findUnique({
          where: {
            organizationId_email: {
              organizationId: organization.id,
              email: dto.email.toLowerCase(),
            },
          },
        })
      : null;

    if (!user) {
      await argon2.hash(dto.password);
      throw new UnauthorizedException('Invalid credentials');
    }
    const validPassword = await argon2.verify(user.passwordHash, dto.password);
    if (!validPassword || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const familyId = randomUUID();
    const sessionId = randomUUID();
    const safeUser = this.toSafeUser(user);
    const tokens = await this.signTokens(safeUser, sessionId, familyId);
    const tokenHash = await argon2.hash(tokens.refreshToken);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.refreshSession.create({
        data: {
          id: sessionId,
          organizationId: user.organizationId,
          userId: user.id,
          familyId,
          tokenHash,
          expiresAt: this.refreshExpiresAt(),
          ...metadata,
        },
      });
      await this.audit.record(
        {
          organizationId: user.organizationId,
          actorUserId: user.id,
          action: 'AUTH_LOGIN',
          entityType: 'RefreshSession',
          entityId: sessionId,
          ipAddress: metadata.ipAddress,
        },
        transaction,
      );
    });
    return { tokens, user: safeUser };
  }

  async refresh(
    refreshToken: string | undefined,
    metadata: SessionMetadata,
  ): Promise<AuthResult> {
    const payload = await this.verifyRefreshToken(refreshToken);
    const session = await this.prisma.refreshSession.findUnique({
      where: { id: payload.sid },
      include: { user: true },
    });
    if (
      !session ||
      session.organizationId !== payload.org ||
      session.userId !== payload.sub ||
      session.familyId !== payload.family ||
      session.expiresAt <= new Date()
    ) {
      throw new UnauthorizedException('Invalid refresh session');
    }

    if (session.revokedAt) {
      await this.revokeFamily(
        session.organizationId,
        session.familyId,
        session.userId,
        metadata.ipAddress,
      );
      throw new UnauthorizedException('Refresh token reuse detected');
    }
    if (!(await argon2.verify(session.tokenHash, refreshToken as string))) {
      await this.revokeFamily(
        session.organizationId,
        session.familyId,
        session.userId,
        metadata.ipAddress,
      );
      throw new UnauthorizedException('Invalid refresh session');
    }
    if (!session.user.isActive) {
      throw new UnauthorizedException('Account disabled');
    }

    const nextSessionId = randomUUID();
    const safeUser = this.toSafeUser(session.user);
    const tokens = await this.signTokens(
      safeUser,
      nextSessionId,
      session.familyId,
    );
    const nextHash = await argon2.hash(tokens.refreshToken);
    await this.prisma.$transaction(async (transaction) => {
      const revoked = await transaction.refreshSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (revoked.count !== 1) {
        throw new UnauthorizedException('Refresh token already used');
      }
      await transaction.refreshSession.create({
        data: {
          id: nextSessionId,
          organizationId: session.organizationId,
          userId: session.userId,
          familyId: session.familyId,
          parentSessionId: session.id,
          tokenHash: nextHash,
          expiresAt: this.refreshExpiresAt(),
          ...metadata,
        },
      });
      await this.audit.record(
        {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          action: 'AUTH_REFRESH_ROTATED',
          entityType: 'RefreshSession',
          entityId: nextSessionId,
          ipAddress: metadata.ipAddress,
        },
        transaction,
      );
    });
    return { tokens, user: safeUser };
  }

  async logout(
    refreshToken: string | undefined,
    organizationId: string,
    userId: string,
    ipAddress?: string,
  ): Promise<void> {
    let sessionId: string | undefined;
    try {
      const payload = await this.verifyRefreshToken(refreshToken);
      sessionId = payload.sid;
    } catch {
      // Logout remains idempotent; browser cookies are always cleared.
    }
    await this.prisma.$transaction(async (transaction) => {
      if (sessionId) {
        await transaction.refreshSession.updateMany({
          where: {
            id: sessionId,
            organizationId,
            userId,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });
      }
      await this.audit.record(
        {
          organizationId,
          actorUserId: userId,
          action: 'AUTH_LOGOUT',
          entityType: 'User',
          entityId: userId,
          ipAddress,
        },
        transaction,
      );
    });
  }

  private async verifyRefreshToken(
    token: string | undefined,
  ): Promise<JwtRefreshPayload> {
    if (!token) {
      throw new UnauthorizedException('Missing refresh token');
    }
    try {
      const payload = await this.jwt.verifyAsync<JwtRefreshPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
      if (payload.type !== 'refresh') {
        throw new UnauthorizedException();
      }
      return payload;
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  private async signTokens(
    user: SafeUser,
    sessionId: string,
    familyId: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const accessPayload: JwtAccessPayload = {
      sub: user.id,
      org: user.organizationId,
      role: user.role,
      email: user.email,
      type: 'access',
    };
    const refreshPayload: Omit<JwtRefreshPayload, 'exp'> = {
      sub: user.id,
      org: user.organizationId,
      sid: sessionId,
      family: familyId,
      type: 'refresh',
    };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(accessPayload, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: this.config.getOrThrow<number>(
          'ACCESS_TOKEN_TTL_SECONDS',
        ),
      }),
      this.jwt.signAsync(refreshPayload, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.config.getOrThrow<number>(
          'REFRESH_TOKEN_TTL_SECONDS',
        ),
      }),
    ]);
    return { accessToken, refreshToken };
  }

  private refreshExpiresAt(): Date {
    return new Date(
      Date.now() +
        this.config.getOrThrow<number>('REFRESH_TOKEN_TTL_SECONDS') * 1_000,
    );
  }

  private async revokeFamily(
    organizationId: string,
    familyId: string,
    userId: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.refreshSession.updateMany({
        where: { organizationId, familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId: userId,
          action: 'AUTH_REFRESH_REUSE_DETECTED',
          entityType: 'RefreshSessionFamily',
          entityId: familyId,
          ipAddress,
        },
        transaction,
      );
    });
  }

  private toSafeUser(user: {
    id: string;
    organizationId: string;
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
  }): SafeUser {
    return {
      id: user.id,
      organizationId: user.organizationId,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    };
  }
}
