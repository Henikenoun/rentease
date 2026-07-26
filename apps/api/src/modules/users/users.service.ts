import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import argon2 from 'argon2';
import { AuditService } from '../../common/audit/audit.service';
import {
  Paginated,
  paginationMeta,
} from '../../common/dto/pagination.dto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { ListUsersDto } from './dto/list-users.dto';

const safeUserSelect = {
  id: true,
  organizationId: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async me(principal: AuthPrincipal): Promise<object> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: principal.userId,
        organizationId: principal.organizationId,
      },
      select: safeUserSelect,
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async list(
    organizationId: string,
    query: ListUsersDto,
  ): Promise<Paginated<object>> {
    const where: Prisma.UserWhereInput = {
      organizationId,
      ...(query.search
        ? {
            OR: [
              { email: { contains: query.search, mode: 'insensitive' } },
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: safeUserSelect,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { data, meta: paginationMeta(query.page, query.limit, total) };
  }

  async createTenant(
    organizationId: string,
    actorUserId: string,
    dto: CreateTenantDto,
  ): Promise<object> {
    const passwordHash = await argon2.hash(dto.password);
    return this.prisma.$transaction(async (transaction) => {
      const tenant = await transaction.user.create({
        data: {
          organizationId,
          email: dto.email.trim().toLowerCase(),
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          passwordHash,
          role: UserRole.TENANT,
        },
        select: safeUserSelect,
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'TENANT_CREATED',
          entityType: 'User',
          entityId: tenant.id,
        },
        transaction,
      );
      return tenant;
    });
  }

  async setActive(
    organizationId: string,
    actorUserId: string,
    userId: string,
    isActive: boolean,
  ): Promise<object> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, organizationId, role: UserRole.TENANT },
      select: { id: true },
    });
    if (!user) {
      throw new NotFoundException('Tenant not found');
    }
    const updated = await this.prisma.$transaction(async (transaction) => {
      const result = await transaction.user.update({
        where: { id: user.id },
        data: { isActive },
        select: safeUserSelect,
      });
      if (!isActive) {
        await transaction.refreshSession.updateMany({
          where: { organizationId, userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: isActive ? 'TENANT_ENABLED' : 'TENANT_DISABLED',
          entityType: 'User',
          entityId: userId,
        },
        transaction,
      );
      return result;
    });
    return updated;
  }
}
