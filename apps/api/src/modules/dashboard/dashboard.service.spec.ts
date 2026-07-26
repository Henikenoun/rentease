import { ClaimStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  it('returns truthful manager payment, SLA and lease-expiry indicators', async () => {
    const expiringAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1_000);
    const prisma = {
      organization: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'TND' }),
      },
      property: { count: jest.fn() },
      lease: { count: jest.fn(), findMany: jest.fn() },
      payment: { count: jest.fn(), aggregate: jest.fn() },
      claim: { count: jest.fn() },
      $queryRaw: jest.fn(),
      $transaction: jest.fn().mockResolvedValue([
        4,
        11,
        1,
        0,
        12,
        2,
        { _sum: { amount: '9000.00' } },
        7,
        1,
        [],
        [],
        [{ status: ClaimStatus.OPEN, count: 4 }],
        { _sum: { amount: '10000.00' } },
        { _sum: { amount: '8000.00' } },
        { _sum: { amount: '1200.00' } },
        3,
        [
          {
            id: '30000000-0000-4000-8000-000000000001',
            endsAt: expiringAt,
            property: { name: 'Appartement Jasmin' },
            tenant: { firstName: 'Youssef', lastName: 'Trabelsi' },
          },
        ],
      ]),
    } as unknown as PrismaService;
    const principal: AuthPrincipal = {
      organizationId: '90000000-0000-4000-8000-000000000001',
      userId: '10000000-0000-4000-8000-000000000001',
      role: UserRole.MANAGER,
      email: 'manager@rentease.tn',
    };

    const result = (await new DashboardService(prisma).summary(
      principal,
    )) as {
      payments: {
        expectedThisMonth: string;
        overdueAmount: string;
        collectionRate: number;
      };
      claims: { slaBreaches: number };
      expiringLeases: Array<{
        propertyName: string;
        tenantName: string;
      }>;
    };

    expect(result.payments).toEqual(
      expect.objectContaining({
        expectedThisMonth: '10000.00',
        overdueAmount: '1200.00',
        collectionRate: 80,
      }),
    );
    expect(result.claims.slaBreaches).toBe(3);
    expect(result.expiringLeases[0]).toEqual(
      expect.objectContaining({
        propertyName: 'Appartement Jasmin',
        tenantName: 'Youssef Trabelsi',
      }),
    );
  });
});
