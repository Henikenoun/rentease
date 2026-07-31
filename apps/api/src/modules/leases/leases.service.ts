import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LeaseStatus,
  Prisma,
  PropertyStatus,
  UserRole,
} from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import {
  Paginated,
  paginationMeta,
} from '../../common/dto/pagination.dto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CreateLeaseDto } from './dto/create-lease.dto';
import { ListLeasesDto } from './dto/list-leases.dto';
import { LeaseStateMachine } from './lease-state-machine';

@Injectable()
export class LeasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: AuthPrincipal,
    query: ListLeasesDto,
  ): Promise<Paginated<object>> {
    const where: Prisma.LeaseWhereInput = {
      organizationId: principal.organizationId,
      status: query.status,
      ...(principal.role === UserRole.TENANT
        ? { tenantId: principal.userId }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.lease.findMany({
        where,
        include: {
          property: {
            select: { id: true, reference: true, name: true, city: true },
          },
          tenant: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.lease.count({ where }),
    ]);
    return { data, meta: paginationMeta(query.page, query.limit, total) };
  }

  async findOne(principal: AuthPrincipal, id: string): Promise<object> {
    const lease = await this.prisma.lease.findFirst({
      where: {
        id,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? { tenantId: principal.userId }
          : {}),
      },
      include: {
        property: true,
        tenant: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });
    if (!lease) {
      throw new NotFoundException('Lease not found');
    }
    return lease;
  }

  async create(
    organizationId: string,
    actorUserId: string,
    dto: CreateLeaseDto,
  ): Promise<object> {
    this.assertDates(dto.startsAt, dto.endsAt);
    const [property, tenant] = await Promise.all([
      this.prisma.property.findFirst({
        where: {
          id: dto.propertyId,
          organizationId,
          status: { not: PropertyStatus.ARCHIVED },
        },
        select: { id: true, currency: true },
      }),
      this.prisma.user.findFirst({
        where: {
          id: dto.tenantId,
          organizationId,
          role: UserRole.TENANT,
          isActive: true,
        },
        select: { id: true },
      }),
    ]);
    if (!property) {
      throw new NotFoundException('Property not found');
    }
    if (!tenant) {
      throw new NotFoundException('Active tenant not found');
    }
    if (property.currency !== dto.currency) {
      throw new ConflictException('Lease currency must match property currency');
    }

    return this.prisma.$transaction(async (transaction) => {
      const lease = await transaction.lease.create({
        data: {
          organizationId,
          propertyId: property.id,
          tenantId: tenant.id,
          startsAt: new Date(dto.startsAt),
          endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
          monthlyRent: new Prisma.Decimal(dto.monthlyRent),
          // BES-01 : à la création, le loyer courant est aussi le loyer de
          // base. Les indexations feront diverger les deux valeurs sans
          // jamais écraser la référence contractuelle.
          baseRent: new Prisma.Decimal(dto.monthlyRent),
          depositAmount: new Prisma.Decimal(dto.depositAmount),
          currency: dto.currency,
        },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'LEASE_CREATED',
          entityType: 'Lease',
          entityId: lease.id,
        },
        transaction,
      );
      return lease;
    });
  }

  async transition(
    organizationId: string,
    actorUserId: string,
    id: string,
    target: LeaseStatus,
  ): Promise<object> {
    const current = await this.prisma.lease.findFirst({
      where: { id, organizationId },
      select: { id: true, propertyId: true, status: true },
    });
    if (!current) {
      throw new NotFoundException('Lease not found');
    }
    LeaseStateMachine.assertTransition(current.status, target);

    try {
      const updated = await this.prisma.$transaction(async (transaction) => {
        const changed = await transaction.lease.updateMany({
          where: {
            id,
            organizationId,
            status: current.status,
          },
          data: {
            status: target,
            noticeAt: target === LeaseStatus.NOTICE ? new Date() : undefined,
            endedAt: target === LeaseStatus.ENDED ? new Date() : undefined,
          },
        });
        if (changed.count !== 1) {
          throw new ConflictException('Lease was modified concurrently');
        }
        if (
          target === LeaseStatus.ACTIVE &&
          current.status === LeaseStatus.DRAFT
        ) {
          const occupied = await transaction.property.updateMany({
            where: {
              id: current.propertyId,
              organizationId,
              status: PropertyStatus.AVAILABLE,
            },
            data: { status: PropertyStatus.OCCUPIED },
          });
          if (occupied.count !== 1) {
            throw new ConflictException(
              'Only an available property can receive an active lease',
            );
          }
        }
        if (
          target === LeaseStatus.ACTIVE &&
          current.status === LeaseStatus.NOTICE
        ) {
          const occupied = await transaction.property.count({
            where: {
              id: current.propertyId,
              organizationId,
              status: PropertyStatus.OCCUPIED,
            },
          });
          if (occupied !== 1) {
            throw new ConflictException(
              'A resumed lease requires an occupied property',
            );
          }
        }
        if (
          (target === LeaseStatus.ENDED ||
            target === LeaseStatus.CANCELLED) &&
          (current.status === LeaseStatus.ACTIVE ||
            current.status === LeaseStatus.NOTICE)
        ) {
          await transaction.property.updateMany({
            where: { id: current.propertyId, organizationId },
            data: { status: PropertyStatus.AVAILABLE },
          });
        }
        const lease = await transaction.lease.findFirstOrThrow({
          where: { id, organizationId },
          include: { property: true },
        });
        await this.audit.record(
          {
            organizationId,
            actorUserId,
            action: 'LEASE_STATUS_CHANGED',
            entityType: 'Lease',
            entityId: id,
            metadata: { from: current.status, to: target },
          },
          transaction,
        );
        return lease;
      });
      return updated;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        target === LeaseStatus.ACTIVE
      ) {
        throw new ConflictException(
          'This property already has an active or notice lease',
        );
      }
      throw error;
    }
  }

  private assertDates(startsAt: string, endsAt?: string): void {
    if (endsAt && new Date(endsAt) < new Date(startsAt)) {
      throw new BadRequestException('endsAt must not precede startsAt');
    }
  }
}
