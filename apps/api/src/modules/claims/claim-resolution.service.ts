import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ClaimEventType,
  ClaimEventVisibility,
  ClaimStatus,
  Prisma,
} from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { ClaimStateMachine } from './claim-state-machine';
import { RateClaimDto } from './dto/rate-claim.dto';
import { ReopenClaimDto } from './dto/reopen-claim.dto';
import { ResolveClaimDto } from './dto/resolve-claim.dto';

const CLAIM_DETAIL_INCLUDE = {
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
} satisfies Prisma.ClaimInclude;

@Injectable()
export class ClaimResolutionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async propose(
    organizationId: string,
    actorUserId: string,
    claimId: string,
    dto: ResolveClaimDto,
  ): Promise<object> {
    const summary = dto.summary.trim();
    if (summary.length < 10) {
      throw new BadRequestException(
        'Resolution summary must contain at least 10 characters',
      );
    }
    const current = await this.prisma.claim.findFirst({
      where: { id: claimId, organizationId },
    });
    if (!current) {
      throw new NotFoundException('Claim not found');
    }
    ClaimStateMachine.assertTransition(
      current.status,
      ClaimStatus.RESOLVED,
    );
    const resolvedAt = new Date();

    return this.prisma.$transaction(async (transaction) => {
      await this.updateWithRevision(
        transaction,
        claimId,
        organizationId,
        current.status,
        current.revision,
        {
          status: ClaimStatus.RESOLVED,
          resolutionSummary: summary,
          resolvedAt,
          resolutionConfirmedAt: null,
          satisfactionRating: null,
          closedAt: null,
          lastActivityAt: resolvedAt,
          revision: { increment: 1 },
        },
      );
      await transaction.claimEvent.create({
        data: {
          organizationId,
          claimId,
          actorUserId,
          type: ClaimEventType.RESOLUTION_PROPOSED,
          visibility: ClaimEventVisibility.TENANT,
          message: summary,
          metadata: {
            from: current.status,
            to: ClaimStatus.RESOLVED,
          },
        },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'CLAIM_RESOLUTION_PROPOSED',
          entityType: 'Claim',
          entityId: claimId,
          metadata: { fromStatus: current.status },
        },
        transaction,
      );
      return this.findDetail(transaction, organizationId, claimId);
    });
  }

  async confirm(
    principal: AuthPrincipal,
    claimId: string,
  ): Promise<object> {
    const current = await this.findTenantClaim(principal, claimId);
    ClaimStateMachine.assertTransition(
      current.status,
      ClaimStatus.CLOSED,
    );
    if (!current.resolutionSummary) {
      throw new ConflictException(
        'Claim has no resolution proposal to confirm',
      );
    }
    const confirmedAt = new Date();

    return this.prisma.$transaction(async (transaction) => {
      await this.updateWithRevision(
        transaction,
        claimId,
        principal.organizationId,
        ClaimStatus.RESOLVED,
        current.revision,
        {
          status: ClaimStatus.CLOSED,
          resolutionConfirmedAt: confirmedAt,
          closedAt: confirmedAt,
          lastActivityAt: confirmedAt,
          revision: { increment: 1 },
        },
      );
      await transaction.claimEvent.create({
        data: {
          organizationId: principal.organizationId,
          claimId,
          actorUserId: principal.userId,
          type: ClaimEventType.RESOLUTION_CONFIRMED,
          visibility: ClaimEventVisibility.TENANT,
          message: 'Le locataire confirme que la résolution est satisfaisante.',
          metadata: {
            from: ClaimStatus.RESOLVED,
            to: ClaimStatus.CLOSED,
          },
        },
      });
      await this.audit.record(
        {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'CLAIM_RESOLUTION_CONFIRMED',
          entityType: 'Claim',
          entityId: claimId,
        },
        transaction,
      );
      return this.findDetail(
        transaction,
        principal.organizationId,
        claimId,
      );
    });
  }

  async reopen(
    principal: AuthPrincipal,
    claimId: string,
    dto: ReopenClaimDto,
  ): Promise<object> {
    const reason = dto.reason.trim();
    if (reason.length < 5) {
      throw new BadRequestException(
        'Reopen reason must contain at least 5 characters',
      );
    }
    const current = await this.findTenantClaim(principal, claimId);
    ClaimStateMachine.assertTransition(
      current.status,
      ClaimStatus.IN_PROGRESS,
    );
    const reopenedAt = new Date();

    return this.prisma.$transaction(async (transaction) => {
      await this.updateWithRevision(
        transaction,
        claimId,
        principal.organizationId,
        ClaimStatus.RESOLVED,
        current.revision,
        {
          status: ClaimStatus.IN_PROGRESS,
          resolvedAt: null,
          resolutionConfirmedAt: null,
          satisfactionRating: null,
          closedAt: null,
          lastActivityAt: reopenedAt,
          revision: { increment: 1 },
        },
      );
      await transaction.claimEvent.create({
        data: {
          organizationId: principal.organizationId,
          claimId,
          actorUserId: principal.userId,
          type: ClaimEventType.REOPENED,
          visibility: ClaimEventVisibility.TENANT,
          message: reason,
          metadata: {
            from: ClaimStatus.RESOLVED,
            to: ClaimStatus.IN_PROGRESS,
          },
        },
      });
      await this.audit.record(
        {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'CLAIM_REOPENED',
          entityType: 'Claim',
          entityId: claimId,
          metadata: { reason },
        },
        transaction,
      );
      return this.findDetail(
        transaction,
        principal.organizationId,
        claimId,
      );
    });
  }

  async rate(
    principal: AuthPrincipal,
    claimId: string,
    dto: RateClaimDto,
  ): Promise<object> {
    const current = await this.findTenantClaim(principal, claimId);
    if (
      current.status !== ClaimStatus.CLOSED ||
      current.resolutionConfirmedAt === null
    ) {
      throw new ConflictException(
        'Only a confirmed closed claim can be rated',
      );
    }
    if (current.satisfactionRating === dto.rating) {
      return this.findDetail(
        this.prisma,
        principal.organizationId,
        claimId,
      );
    }
    const ratedAt = new Date();

    return this.prisma.$transaction(async (transaction) => {
      await this.updateWithRevision(
        transaction,
        claimId,
        principal.organizationId,
        ClaimStatus.CLOSED,
        current.revision,
        {
          satisfactionRating: dto.rating,
          lastActivityAt: ratedAt,
          revision: { increment: 1 },
        },
      );
      await transaction.claimEvent.create({
        data: {
          organizationId: principal.organizationId,
          claimId,
          actorUserId: principal.userId,
          type: ClaimEventType.RATED,
          visibility: ClaimEventVisibility.TENANT,
          message: `Satisfaction : ${dto.rating}/5.`,
          metadata: { rating: dto.rating },
        },
      });
      await this.audit.record(
        {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'CLAIM_RATED',
          entityType: 'Claim',
          entityId: claimId,
          metadata: { rating: dto.rating },
        },
        transaction,
      );
      return this.findDetail(
        transaction,
        principal.organizationId,
        claimId,
      );
    });
  }

  private async findTenantClaim(
    principal: AuthPrincipal,
    claimId: string,
  ) {
    const claim = await this.prisma.claim.findFirst({
      where: {
        id: claimId,
        organizationId: principal.organizationId,
        tenantId: principal.userId,
      },
    });
    if (!claim) {
      throw new NotFoundException('Claim not found');
    }
    return claim;
  }

  private async updateWithRevision(
    transaction: Prisma.TransactionClient,
    claimId: string,
    organizationId: string,
    status: ClaimStatus,
    revision: number,
    data: Prisma.ClaimUpdateManyMutationInput,
  ): Promise<void> {
    const changed = await transaction.claim.updateMany({
      where: {
        id: claimId,
        organizationId,
        status,
        revision,
      },
      data,
    });
    if (changed.count !== 1) {
      throw new ConflictException('Claim was modified concurrently');
    }
  }

  private findDetail(
    client: Prisma.TransactionClient | PrismaService,
    organizationId: string,
    claimId: string,
  ): Promise<object> {
    return client.claim.findFirstOrThrow({
      where: { id: claimId, organizationId },
      include: CLAIM_DETAIL_INCLUDE,
    });
  }
}
