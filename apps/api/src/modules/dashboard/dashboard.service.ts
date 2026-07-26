import { Injectable } from '@nestjs/common';
import {
  ClaimPriority,
  ClaimStatus,
  LeaseStatus,
  PaymentStatus,
  Prisma,
  PropertyStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  summary(principal: AuthPrincipal): Promise<object> {
    return principal.role === UserRole.MANAGER
      ? this.managerSummary(principal.organizationId)
      : this.tenantSummary(principal.organizationId, principal.userId);
  }

  private async managerSummary(organizationId: string): Promise<object> {
    const now = new Date();
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { currency: true },
    });
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const monthEnd = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    );
    const leaseExpiryCutoff = new Date(
      now.getTime() + 90 * 24 * 60 * 60 * 1_000,
    );
    const seriesStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1),
    );
    const [
      availableProperties,
      occupiedProperties,
      maintenanceProperties,
      archivedProperties,
      liveLeases,
      overduePayments,
      paidThisMonth,
      openClaims,
      emergencyClaims,
      paymentSeries,
      paidByProperty,
      claimsByStatusRows,
      expectedThisMonth,
      collectedDueThisMonth,
      overdueAmount,
      slaBreaches,
      expiringLeaseRows,
    ] = await this.prisma.$transaction([
      this.prisma.property.count({
        where: { organizationId, status: PropertyStatus.AVAILABLE },
      }),
      this.prisma.property.count({
        where: { organizationId, status: PropertyStatus.OCCUPIED },
      }),
      this.prisma.property.count({
        where: { organizationId, status: PropertyStatus.MAINTENANCE },
      }),
      this.prisma.property.count({
        where: { organizationId, status: PropertyStatus.ARCHIVED },
      }),
      this.prisma.lease.count({
        where: {
          organizationId,
          status: { in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE] },
        },
      }),
      this.prisma.payment.count({
        where: {
          organizationId,
          status: PaymentStatus.PENDING,
          dueAt: { lt: now },
        },
      }),
      this.prisma.payment.aggregate({
        where: {
          organizationId,
          status: PaymentStatus.PAID,
          paidAt: { gte: monthStart },
        },
        _sum: { amount: true },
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
        },
      }),
      this.prisma.claim.count({
        where: {
          organizationId,
          priority: ClaimPriority.EMERGENCY,
          status: { notIn: [ClaimStatus.RESOLVED, ClaimStatus.CLOSED] },
        },
      }),
      this.prisma.$queryRaw<
        Array<{ month: string; currency: string; amount: string }>
      >(Prisma.sql`
        SELECT
          to_char(date_trunc('month', "paid_at"), 'YYYY-MM') AS "month",
          "currency",
          SUM("amount")::text AS "amount"
        FROM "payments"
        WHERE "organization_id" = ${organizationId}::uuid
          AND "status" = 'PAID'::"PaymentStatus"
          AND "paid_at" >= ${seriesStart}
        GROUP BY 1, 2
        ORDER BY 1 ASC, 2 ASC
      `),
      this.prisma.$queryRaw<
        Array<{
          propertyId: string;
          reference: string;
          name: string;
          currency: string;
          amount: string;
        }>
      >(Prisma.sql`
        SELECT
          property."id"::text AS "propertyId",
          property."reference",
          property."name",
          payment."currency",
          SUM(payment."amount")::text AS "amount"
        FROM "payments" payment
        INNER JOIN "leases" lease ON lease."id" = payment."lease_id"
        INNER JOIN "properties" property ON property."id" = lease."property_id"
        WHERE payment."organization_id" = ${organizationId}::uuid
          AND payment."status" = 'PAID'::"PaymentStatus"
          AND payment."paid_at" >= ${monthStart}
        GROUP BY property."id", property."reference", property."name", payment."currency"
        ORDER BY SUM(payment."amount") DESC
      `),
      this.prisma.$queryRaw<Array<{ status: ClaimStatus; count: number }>>(
        Prisma.sql`
          SELECT "status"::text AS "status", COUNT(*)::int AS "count"
          FROM "claims"
          WHERE "organization_id" = ${organizationId}::uuid
          GROUP BY "status"
          ORDER BY "status"
        `,
      ),
      this.prisma.payment.aggregate({
        where: {
          organizationId,
          dueAt: { gte: monthStart, lt: monthEnd },
          status: {
            in: [
              PaymentStatus.PENDING,
              PaymentStatus.PAID,
              PaymentStatus.FAILED,
            ],
          },
        },
        _sum: { amount: true },
      }),
      this.prisma.payment.aggregate({
        where: {
          organizationId,
          dueAt: { gte: monthStart, lt: monthEnd },
          status: PaymentStatus.PAID,
        },
        _sum: { amount: true },
      }),
      this.prisma.payment.aggregate({
        where: {
          organizationId,
          status: PaymentStatus.PENDING,
          dueAt: { lt: now },
        },
        _sum: { amount: true },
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
          OR: [
            {
              firstRespondedAt: null,
              responseDueAt: { lt: now },
            },
            { resolutionDueAt: { lt: now } },
          ],
        },
      }),
      this.prisma.lease.findMany({
        where: {
          organizationId,
          status: { in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE] },
          endsAt: { gte: now, lte: leaseExpiryCutoff },
        },
        select: {
          id: true,
          endsAt: true,
          property: { select: { name: true } },
          tenant: { select: { firstName: true, lastName: true } },
        },
        orderBy: { endsAt: 'asc' },
        take: 20,
      }),
    ]);
    const properties: Record<PropertyStatus, number> = {
      [PropertyStatus.AVAILABLE]: availableProperties,
      [PropertyStatus.OCCUPIED]: occupiedProperties,
      [PropertyStatus.MAINTENANCE]: maintenanceProperties,
      [PropertyStatus.ARCHIVED]: archivedProperties,
    };
    const relevantPropertyCount =
      availableProperties + occupiedProperties + maintenanceProperties;
    const claimsByStatus = {
      [ClaimStatus.OPEN]: 0,
      [ClaimStatus.IN_PROGRESS]: 0,
      [ClaimStatus.WAITING_TENANT]: 0,
      [ClaimStatus.RESOLVED]: 0,
      [ClaimStatus.CLOSED]: 0,
      ...Object.fromEntries(
        claimsByStatusRows.map((entry) => [entry.status, entry.count]),
      ),
    };
    const expectedAmount = Number(expectedThisMonth._sum.amount ?? 0);
    const collectedAmount = Number(collectedDueThisMonth._sum.amount ?? 0);

    return {
      mode: 'MANAGER',
      currency: organization.currency,
      properties,
      liveLeases,
      occupancyRate:
        relevantPropertyCount === 0
          ? 0
          : Math.round((liveLeases / relevantPropertyCount) * 1_000) / 10,
      payments: {
        overdue: overduePayments,
        overdueAmount: (overdueAmount._sum.amount ?? 0).toString(),
        expectedThisMonth: (
          expectedThisMonth._sum.amount ?? 0
        ).toString(),
        paidThisMonth: paidThisMonth._sum.amount ?? '0',
        collectionRate:
          expectedAmount === 0
            ? 0
            : Math.round((collectedAmount / expectedAmount) * 1_000) /
              10,
        series: paymentSeries,
        paidByProperty,
      },
      claims: {
        open: openClaims,
        emergency: emergencyClaims,
        slaBreaches,
        byStatus: claimsByStatus,
      },
      expiringLeases: expiringLeaseRows.map((lease) => ({
        id: lease.id,
        endsAt: lease.endsAt,
        propertyName: lease.property.name,
        tenantName: `${lease.tenant.firstName} ${lease.tenant.lastName}`,
      })),
      generatedAt: now,
    };
  }

  private async tenantSummary(
    organizationId: string,
    tenantId: string,
  ): Promise<object> {
    const [lease, pendingPayments, nextPayment, openClaims] =
      await this.prisma.$transaction([
        this.prisma.lease.findFirst({
          where: {
            organizationId,
            tenantId,
            status: { in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE] },
          },
          include: {
            property: {
              select: { id: true, reference: true, name: true, city: true },
            },
          },
          orderBy: { startsAt: 'desc' },
        }),
        this.prisma.payment.aggregate({
          where: {
            organizationId,
            status: PaymentStatus.PENDING,
            lease: { organizationId, tenantId },
          },
          _sum: { amount: true },
          _count: { _all: true },
        }),
        this.prisma.payment.findFirst({
          where: {
            organizationId,
            status: PaymentStatus.PENDING,
            lease: { organizationId, tenantId },
          },
          orderBy: { dueAt: 'asc' },
          select: { id: true, amount: true, currency: true, dueAt: true },
        }),
        this.prisma.claim.count({
          where: {
            organizationId,
            tenantId,
            status: {
              in: [
                ClaimStatus.OPEN,
                ClaimStatus.IN_PROGRESS,
                ClaimStatus.WAITING_TENANT,
              ],
            },
          },
        }),
      ]);
    return {
      mode: 'TENANT',
      lease,
      payments: {
        pendingCount: pendingPayments._count._all,
        pendingTotal: pendingPayments._sum.amount ?? '0',
        next: nextPayment,
      },
      claims: { open: openClaims },
      generatedAt: new Date(),
    };
  }
}
