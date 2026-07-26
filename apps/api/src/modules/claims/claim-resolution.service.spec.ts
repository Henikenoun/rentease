import {
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ClaimEventType, ClaimStatus, UserRole } from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { ClaimResolutionService } from './claim-resolution.service';

describe('ClaimResolutionService', () => {
  const managerClaim = {
    id: '50000000-0000-4000-8000-000000000001',
    organizationId: '90000000-0000-4000-8000-000000000001',
    tenantId: '10000000-0000-4000-8000-000000000002',
    status: ClaimStatus.IN_PROGRESS,
    revision: 3,
    resolutionSummary: null,
    resolutionConfirmedAt: null,
    satisfactionRating: null,
  };

  it('proposes an auditable resolution with optimistic concurrency', async () => {
    const transaction = {
      claim: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirstOrThrow: jest.fn().mockResolvedValue({
          ...managerClaim,
          status: ClaimStatus.RESOLVED,
          revision: 4,
        }),
      },
      claimEvent: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      claim: { findFirst: jest.fn().mockResolvedValue(managerClaim) },
      $transaction: jest.fn(
        async (work: (client: typeof transaction) => Promise<unknown>) =>
          work(transaction),
      ),
    } as unknown as PrismaService;
    const audit = {
      record: jest.fn().mockResolvedValue(undefined),
    } as unknown as AuditService;
    const service = new ClaimResolutionService(prisma, audit);

    await service.propose(
      managerClaim.organizationId,
      '10000000-0000-4000-8000-000000000001',
      managerClaim.id,
      {
        summary:
          '  Le joint a été remplacé et le test d’étanchéité est concluant.  ',
      },
    );

    expect(transaction.claim.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: ClaimStatus.IN_PROGRESS,
          revision: 3,
        }),
        data: expect.objectContaining({
          status: ClaimStatus.RESOLVED,
          resolutionSummary:
            'Le joint a été remplacé et le test d’étanchéité est concluant.',
        }),
      }),
    );
    expect(transaction.claimEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: ClaimEventType.RESOLUTION_PROPOSED,
        }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CLAIM_RESOLUTION_PROPOSED',
      }),
      transaction,
    );
  });

  it('does not expose another tenant claim', async () => {
    const prisma = {
      claim: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new ClaimResolutionService(
      prisma,
      { record: jest.fn() } as unknown as AuditService,
    );
    const tenant: AuthPrincipal = {
      organizationId: managerClaim.organizationId,
      userId: managerClaim.tenantId,
      role: UserRole.TENANT,
      email: 'locataire@rentease.tn',
    };

    await expect(service.confirm(tenant, managerClaim.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects a rating before tenant confirmation', async () => {
    const prisma = {
      claim: {
        findFirst: jest.fn().mockResolvedValue({
          ...managerClaim,
          status: ClaimStatus.RESOLVED,
          resolutionSummary: 'Intervention terminée.',
        }),
      },
    } as unknown as PrismaService;
    const service = new ClaimResolutionService(
      prisma,
      { record: jest.fn() } as unknown as AuditService,
    );
    const tenant: AuthPrincipal = {
      organizationId: managerClaim.organizationId,
      userId: managerClaim.tenantId,
      role: UserRole.TENANT,
      email: 'locataire@rentease.tn',
    };

    await expect(
      service.rate(tenant, managerClaim.id, { rating: 5 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
