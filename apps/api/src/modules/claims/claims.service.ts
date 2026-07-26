import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ClaimEventType,
  ClaimEventVisibility,
  ClaimPriority,
  ClaimStatus,
  LeaseStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import {
  Paginated,
  paginationMeta,
} from '../../common/dto/pagination.dto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { AiQueueService } from '../ai/ai-queue.service';
import { ClaimStateMachine } from './claim-state-machine';
import { AssignClaimDto } from './dto/assign-claim.dto';
import { CreateClaimMessageDto } from './dto/create-claim-message.dto';
import { CreateClaimDto } from './dto/create-claim.dto';
import { ListClaimsDto } from './dto/list-claims.dto';
import { TransitionClaimDto } from './dto/transition-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';
import { EmergencyDetector } from './emergency-detector';

const OPEN_STATUSES: ClaimStatus[] = [
  ClaimStatus.OPEN,
  ClaimStatus.IN_PROGRESS,
  ClaimStatus.WAITING_TENANT,
  ClaimStatus.RESOLVED,
];

@Injectable()
export class ClaimsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
    private readonly aiQueue: AiQueueService,
  ) {}

  async list(
    principal: AuthPrincipal,
    query: ListClaimsDto,
  ): Promise<Paginated<object>> {
    const now = new Date();
    const where: Prisma.ClaimWhereInput = {
      organizationId: principal.organizationId,
      status: query.status,
      priority: query.priority,
      assignedToId: query.assigneeId,
      ...(query.propertyId || query.buildingId || query.floorId
        ? {
            lease: {
              property: {
                id: query.propertyId,
                buildingId: query.buildingId,
                floorId: query.floorId,
              },
            },
          }
        : {}),
      ...(query.overdue
        ? {
            status: { in: OPEN_STATUSES },
            OR: [
              { firstRespondedAt: null, responseDueAt: { lt: now } },
              { resolutionDueAt: { lt: now } },
            ],
          }
        : {}),
      ...(principal.role === UserRole.TENANT
        ? { tenantId: principal.userId }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.claim.findMany({
        where,
        include: {
          lease: {
            select: {
              id: true,
              property: {
                include: { building: true, floor: true },
              },
            },
          },
          tenant: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          assignedTo: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.claim.count({ where }),
    ]);
    return { data, meta: paginationMeta(query.page, query.limit, total) };
  }

  async findOne(principal: AuthPrincipal, id: string): Promise<object> {
    const claim = await this.prisma.claim.findFirst({
      where: {
        id,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? { tenantId: principal.userId }
          : {}),
      },
      include: {
        lease: {
          include: {
            property: { include: { building: true, floor: true } },
          },
        },
        tenant: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        assignedTo: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });
    if (!claim) {
      throw new NotFoundException('Claim not found');
    }
    return claim;
  }

  async create(
    principal: AuthPrincipal,
    dto: CreateClaimDto,
  ): Promise<object> {
    const lease = await this.prisma.lease.findFirst({
      where: {
        id: dto.leaseId,
        organizationId: principal.organizationId,
        tenantId: principal.userId,
        status: { in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE] },
      },
      select: { id: true },
    });
    if (!lease) {
      throw new NotFoundException('Live tenant lease not found');
    }
    const safety = EmergencyDetector.analyze(`${dto.title} ${dto.description}`);
    const priority = safety.requiresEmergencyAction
      ? ClaimPriority.EMERGENCY
      : ClaimPriority.MEDIUM;
    const now = new Date();
    const sla = this.slaFor(priority);

    const created = await this.prisma.$transaction(async (transaction) => {
      const claim = await transaction.claim.create({
        data: {
          organizationId: principal.organizationId,
          tenantId: principal.userId,
          leaseId: lease.id,
          title: dto.title.trim(),
          description: dto.description.trim(),
          attachments: dto.attachments ?? Prisma.JsonNull,
          priority,
          responseDueAt: new Date(now.getTime() + sla.responseMinutes * 60_000),
          resolutionDueAt: new Date(
            now.getTime() + sla.resolutionMinutes * 60_000,
          ),
          lastActivityAt: now,
        },
      });
      await transaction.claimEvent.create({
        data: {
          organizationId: principal.organizationId,
          claimId: claim.id,
          actorUserId: principal.userId,
          type: ClaimEventType.CREATED,
          visibility: ClaimEventVisibility.TENANT,
          metadata: {
            priority,
            responseDueAt: claim.responseDueAt?.toISOString() ?? null,
            resolutionDueAt: claim.resolutionDueAt?.toISOString() ?? null,
          },
        },
      });
      await this.audit.record(
        {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'CLAIM_CREATED',
          entityType: 'Claim',
          entityId: claim.id,
          metadata: {
            emergencyTermsDetected: safety.matchedTerms.length,
          },
        },
        transaction,
      );
      return {
        ...claim,
        safetyNotice: safety.requiresEmergencyAction
          ? 'Danger potentiel détecté : contactez immédiatement les services d’urgence appropriés. RentEase ne remplace pas un service d’urgence.'
          : undefined,
      };
    });
    if (this.config.get<boolean>('AI_AUTO_TRIAGE') ?? false) {
      const triage = await this.aiQueue
        .enqueueClaimTriage(principal, created.id)
        .catch(() => undefined);
      return {
        ...created,
        autoTriage: triage ?? {
          enqueued: false,
          mode: 'DEGRADED',
          workerAvailable: false,
        },
      };
    }
    return created;
  }

  async update(
    organizationId: string,
    actorUserId: string,
    id: string,
    dto: UpdateClaimDto,
  ): Promise<object> {
    const current = await this.prisma.claim.findFirst({
      where: { id, organizationId },
    });
    if (!current) {
      throw new NotFoundException('Claim not found');
    }
    if (dto.status && dto.status !== current.status) {
      ClaimStateMachine.assertTransition(current.status, dto.status);
    }
    const expectedRevision = dto.revision ?? current.revision;
    const now = new Date();

    return this.prisma.$transaction(async (transaction) => {
      const changed = await transaction.claim.updateMany({
        where: {
          id,
          organizationId,
          status: current.status,
          revision: expectedRevision,
        },
        data: {
          status: dto.status,
          priority: dto.priority,
          revision: { increment: 1 },
          lastActivityAt: now,
          firstRespondedAt:
            dto.status === ClaimStatus.IN_PROGRESS &&
            current.firstRespondedAt === null
              ? now
              : undefined,
          resolvedAt:
            dto.status === ClaimStatus.RESOLVED
              ? now
              : dto.status === ClaimStatus.IN_PROGRESS
                ? null
                : undefined,
          closedAt: dto.status === ClaimStatus.CLOSED ? now : undefined,
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException('Claim was modified concurrently');
      }
      if (dto.status && dto.status !== current.status) {
        await transaction.claimEvent.create({
          data: {
            organizationId,
            claimId: id,
            actorUserId,
            type: ClaimEventType.STATUS_CHANGED,
            visibility: ClaimEventVisibility.TENANT,
            metadata: { from: current.status, to: dto.status },
          },
        });
      }
      if (dto.priority && dto.priority !== current.priority) {
        await transaction.claimEvent.create({
          data: {
            organizationId,
            claimId: id,
            actorUserId,
            type: ClaimEventType.PRIORITY_CHANGED,
            visibility: ClaimEventVisibility.TENANT,
            metadata: { from: current.priority, to: dto.priority },
          },
        });
      }
      const claim = await transaction.claim.findFirstOrThrow({
        where: { id, organizationId },
        include: { assignedTo: true },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'CLAIM_UPDATED',
          entityType: 'Claim',
          entityId: id,
          metadata: {
            fromStatus: current.status,
            toStatus: dto.status ?? current.status,
            priority: dto.priority ?? null,
            revision: claim.revision,
          },
        },
        transaction,
      );
      return claim;
    });
  }

  transition(
    organizationId: string,
    actorUserId: string,
    id: string,
    dto: TransitionClaimDto,
  ): Promise<object> {
    return this.update(organizationId, actorUserId, id, {
      status: dto.status,
      revision: dto.revision,
    }).then(async (claim) => {
      if (dto.note?.trim()) {
        await this.addMessage(
          {
            organizationId,
            userId: actorUserId,
            role: UserRole.MANAGER,
            email: '',
          },
          id,
          {
            message: dto.note,
            visibility: ClaimEventVisibility.TENANT,
          },
        );
      }
      return claim;
    });
  }

  async assign(
    organizationId: string,
    actorUserId: string,
    id: string,
    dto: AssignClaimDto,
  ): Promise<object> {
    if (dto.assigneeId) {
      const manager = await this.prisma.user.count({
        where: {
          id: dto.assigneeId,
          organizationId,
          role: UserRole.MANAGER,
          isActive: true,
        },
      });
      if (manager !== 1) {
        throw new NotFoundException('Active manager not found');
      }
    }
    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.claim.findFirst({
        where: { id, organizationId },
        select: { assignedToId: true, revision: true },
      });
      if (!current) {
        throw new NotFoundException('Claim not found');
      }
      const changed = await transaction.claim.updateMany({
        where: { id, organizationId, revision: dto.revision },
        data: {
          assignedToId: dto.assigneeId ?? null,
          revision: { increment: 1 },
          lastActivityAt: new Date(),
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException('Claim was modified concurrently');
      }
      await transaction.claimEvent.create({
        data: {
          organizationId,
          claimId: id,
          actorUserId,
          type: ClaimEventType.ASSIGNED,
          visibility: ClaimEventVisibility.TENANT,
          metadata: {
            from: current.assignedToId,
            to: dto.assigneeId ?? null,
          },
        },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'CLAIM_ASSIGNED',
          entityType: 'Claim',
          entityId: id,
          metadata: { assigneeId: dto.assigneeId ?? null },
        },
        transaction,
      );
      return transaction.claim.findFirstOrThrow({
        where: { id, organizationId },
        include: { assignedTo: true },
      });
    });
  }

  async addMessage(
    principal: AuthPrincipal,
    claimId: string,
    dto: CreateClaimMessageDto,
  ): Promise<object> {
    const claim = await this.prisma.claim.findFirst({
      where: {
        id: claimId,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? { tenantId: principal.userId }
          : {}),
      },
    });
    if (!claim) {
      throw new NotFoundException('Claim not found');
    }
    if (claim.status === ClaimStatus.CLOSED) {
      throw new ConflictException('A closed claim cannot receive messages');
    }
    const visibility =
      principal.role === UserRole.TENANT
        ? ClaimEventVisibility.TENANT
        : dto.visibility;
    const now = new Date();
    return this.prisma.$transaction(async (transaction) => {
      const event = await transaction.claimEvent.create({
        data: {
          organizationId: principal.organizationId,
          claimId,
          actorUserId: principal.userId,
          type: ClaimEventType.MESSAGE,
          visibility,
          message: dto.message.trim(),
        },
      });
      const changed = await transaction.claim.updateMany({
        where: {
          id: claimId,
          organizationId: principal.organizationId,
          revision: claim.revision,
        },
        data: {
          revision: { increment: 1 },
          lastActivityAt: now,
          firstRespondedAt:
            principal.role === UserRole.MANAGER &&
            visibility === ClaimEventVisibility.TENANT &&
            claim.firstRespondedAt === null
              ? now
              : undefined,
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException('Claim was modified concurrently');
      }
      await this.audit.record(
        {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'CLAIM_MESSAGE_ADDED',
          entityType: 'Claim',
          entityId: claimId,
          metadata: { eventId: event.id, visibility },
        },
        transaction,
      );
      return event;
    });
  }

  async timeline(
    principal: AuthPrincipal,
    claimId: string,
  ): Promise<object[]> {
    const claim = await this.prisma.claim.count({
      where: {
        id: claimId,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? { tenantId: principal.userId }
          : {}),
      },
    });
    if (claim !== 1) {
      throw new NotFoundException('Claim not found');
    }
    return this.prisma.claimEvent.findMany({
      where: {
        organizationId: principal.organizationId,
        claimId,
        ...(principal.role === UserRole.TENANT
          ? { visibility: ClaimEventVisibility.TENANT }
          : {}),
      },
      include: {
        actor: {
          select: { id: true, firstName: true, lastName: true, role: true },
        },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async supervision(organizationId: string): Promise<object> {
    const now = new Date();
    const [
      byStatusRows,
      byPriorityRows,
      responseOverdue,
      resolutionOverdue,
      unassigned,
      oldest,
    ] = await this.prisma.$transaction([
      this.prisma.claim.groupBy({
        by: ['status'],
        where: { organizationId },
        orderBy: { status: 'asc' },
        _count: { id: true },
      }),
      this.prisma.claim.groupBy({
        by: ['priority'],
        where: {
          organizationId,
          status: { in: OPEN_STATUSES },
        },
        orderBy: { priority: 'asc' },
        _count: { id: true },
      }),
      this.prisma.claim.count({
        where: {
          organizationId,
          status: { in: OPEN_STATUSES },
          firstRespondedAt: null,
          responseDueAt: { lt: now },
        },
      }),
      this.prisma.claim.count({
        where: {
          organizationId,
          status: { in: OPEN_STATUSES },
          resolutionDueAt: { lt: now },
        },
      }),
      this.prisma.claim.count({
        where: {
          organizationId,
          status: {
            in: [
              ClaimStatus.OPEN,
              ClaimStatus.IN_PROGRESS,
              ClaimStatus.WAITING_TENANT,
            ],
          },
          assignedToId: null,
        },
      }),
      this.prisma.claim.findMany({
        where: {
          organizationId,
          status: {
            in: [
              ClaimStatus.OPEN,
              ClaimStatus.IN_PROGRESS,
              ClaimStatus.WAITING_TENANT,
            ],
          },
        },
        include: {
          assignedTo: {
            select: { id: true, firstName: true, lastName: true },
          },
          lease: {
            select: {
              property: {
                select: {
                  id: true,
                  reference: true,
                  name: true,
                  building: {
                    select: { id: true, reference: true, name: true },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
        take: 10,
      }),
    ]);
    const statusCounts = byStatusRows as Array<{
      status: ClaimStatus;
      _count: { id: number };
    }>;
    const priorityCounts = byPriorityRows as Array<{
      priority: ClaimPriority;
      _count: { id: number };
    }>;
    return {
      generatedAt: now,
      byStatus: Object.fromEntries(
        statusCounts.map((row) => [row.status, row._count.id]),
      ),
      byPriority: Object.fromEntries(
        priorityCounts.map((row) => [row.priority, row._count.id]),
      ),
      sla: { responseOverdue, resolutionOverdue },
      unassigned,
      oldest,
    };
  }

  private slaFor(priority: ClaimPriority): {
    responseMinutes: number;
    resolutionMinutes: number;
  } {
    const values: Record<
      ClaimPriority,
      { responseMinutes: number; resolutionMinutes: number }
    > = {
      [ClaimPriority.EMERGENCY]: {
        responseMinutes: 15,
        resolutionMinutes: 120,
      },
      [ClaimPriority.HIGH]: {
        responseMinutes: 240,
        resolutionMinutes: 1_440,
      },
      [ClaimPriority.MEDIUM]: {
        responseMinutes: 480,
        resolutionMinutes: 4_320,
      },
      [ClaimPriority.LOW]: {
        responseMinutes: 1_440,
        resolutionMinutes: 10_080,
      },
    };
    return values[priority];
  }
}
