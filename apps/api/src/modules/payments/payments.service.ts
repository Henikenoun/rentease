import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LeaseStatus,
  PaymentStatus,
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
import { CreatePaymentDto } from './dto/create-payment.dto';
import { ListPaymentsDto } from './dto/list-payments.dto';
import { UpdatePaymentStatusDto } from './dto/update-payment-status.dto';
import { PaymentStateMachine } from './payment-state-machine';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: AuthPrincipal,
    query: ListPaymentsDto,
  ): Promise<Paginated<object>> {
    const dueAt = query.month
      ? this.monthBounds(query.month)
      : undefined;
    const where: Prisma.PaymentWhereInput = {
      organizationId: principal.organizationId,
      status: query.status,
      leaseId: query.leaseId,
      dueAt,
      ...(principal.role === UserRole.TENANT || query.propertyId
        ? {
            lease: {
              organizationId: principal.organizationId,
              ...(principal.role === UserRole.TENANT
                ? { tenantId: principal.userId }
                : {}),
              ...(query.propertyId ? { propertyId: query.propertyId } : {}),
            },
          }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        include: {
          lease: {
            select: {
              id: true,
              tenantId: true,
              property: {
                select: { id: true, reference: true, name: true },
              },
            },
          },
        },
        orderBy: [{ dueAt: 'desc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return { data, meta: paginationMeta(query.page, query.limit, total) };
  }

  async findOne(principal: AuthPrincipal, id: string): Promise<object> {
    const payment = await this.prisma.payment.findFirst({
      where: {
        id,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? {
              lease: {
                organizationId: principal.organizationId,
                tenantId: principal.userId,
              },
            }
          : {}),
      },
      include: { lease: { include: { property: true } } },
    });
    if (!payment) {
      throw new NotFoundException('Payment not found');
    }
    return payment;
  }

  async create(
    organizationId: string,
    actorUserId: string,
    dto: CreatePaymentDto,
  ): Promise<object> {
    const existing = await this.prisma.payment.findUnique({
      where: {
        organizationId_idempotencyKey: {
          organizationId,
          idempotencyKey: dto.idempotencyKey,
        },
      },
    });
    if (existing) {
      if (this.matchesCreateRequest(existing, dto)) {
        return existing;
      }
      throw new ConflictException(
        'Idempotency key was already used with a different payment',
      );
    }

    const lease = await this.prisma.lease.findFirst({
      where: {
        id: dto.leaseId,
        organizationId,
        status: { in: [LeaseStatus.ACTIVE, LeaseStatus.NOTICE] },
      },
      select: { id: true, currency: true },
    });
    if (!lease) {
      throw new NotFoundException('Active lease not found');
    }
    if (lease.currency !== dto.currency) {
      throw new ConflictException('Payment currency must match lease currency');
    }
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const payment = await transaction.payment.create({
          data: {
            organizationId,
            leaseId: lease.id,
            idempotencyKey: dto.idempotencyKey,
            amount: new Prisma.Decimal(dto.amount),
            currency: dto.currency,
            dueAt: new Date(dto.dueAt),
          },
        });
        await this.audit.record(
          {
            organizationId,
            actorUserId,
            action: 'PAYMENT_CREATED',
            entityType: 'Payment',
            entityId: payment.id,
            metadata: { leaseId: lease.id, idempotencyKey: dto.idempotencyKey },
          },
          transaction,
        );
        return payment;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const concurrent = await this.prisma.payment.findUnique({
          where: {
            organizationId_idempotencyKey: {
              organizationId,
              idempotencyKey: dto.idempotencyKey,
            },
          },
        });
        if (concurrent && this.matchesCreateRequest(concurrent, dto)) {
          return concurrent;
        }
        throw new ConflictException(
          'Idempotency key was already used with a different payment',
        );
      }
      throw error;
    }
  }

  async transition(
    organizationId: string,
    actorUserId: string,
    id: string,
    dto: UpdatePaymentStatusDto,
  ): Promise<object> {
    const current = await this.prisma.payment.findFirst({
      where: { id, organizationId },
    });
    if (!current) {
      throw new NotFoundException('Payment not found');
    }
    PaymentStateMachine.assertTransition(current.status, dto.status);
    const paidAt =
      dto.status === PaymentStatus.PAID
        ? dto.paidAt
          ? new Date(dto.paidAt)
          : new Date()
        : current.paidAt;
    return this.prisma.$transaction(async (transaction) => {
      const changed = await transaction.payment.updateMany({
        where: { id, organizationId, status: current.status },
        data: {
          status: dto.status,
          method: dto.method,
          reference: dto.reference?.trim(),
          paidAt,
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException('Payment was modified concurrently');
      }
      const payment = await transaction.payment.findFirstOrThrow({
        where: { id, organizationId },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'PAYMENT_STATUS_CHANGED',
          entityType: 'Payment',
          entityId: id,
          metadata: { from: current.status, to: dto.status },
        },
        transaction,
      );
      return payment;
    });
  }

  private sameDate(left: Date, right: Date): boolean {
    return left.toISOString().slice(0, 10) === right.toISOString().slice(0, 10);
  }

  private matchesCreateRequest(
    payment: {
      leaseId: string;
      amount: Prisma.Decimal;
      currency: string;
      dueAt: Date;
    },
    dto: CreatePaymentDto,
  ): boolean {
    return (
      payment.leaseId === dto.leaseId &&
      payment.amount.equals(dto.amount) &&
      payment.currency === dto.currency &&
      this.sameDate(payment.dueAt, new Date(dto.dueAt))
    );
  }

  private monthBounds(month: string): Prisma.DateTimeFilter {
    const [yearText, monthText] = month.split('-');
    const year = Number(yearText);
    const monthIndex = Number(monthText) - 1;
    return {
      gte: new Date(Date.UTC(year, monthIndex, 1)),
      lt: new Date(Date.UTC(year, monthIndex + 1, 1)),
    };
  }
}
