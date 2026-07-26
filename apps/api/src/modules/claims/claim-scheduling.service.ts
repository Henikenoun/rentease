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
} from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ScheduleClaimAppointmentDto } from './dto/schedule-claim-appointment.dto';

const SCHEDULABLE_STATUSES: ClaimStatus[] = [
  ClaimStatus.OPEN,
  ClaimStatus.IN_PROGRESS,
  ClaimStatus.WAITING_TENANT,
];

@Injectable()
export class ClaimSchedulingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async schedule(
    organizationId: string,
    actorUserId: string,
    claimId: string,
    dto: ScheduleClaimAppointmentDto,
  ): Promise<object> {
    const scheduledAt = new Date(dto.scheduledAt);
    const currentTime = Date.now();
    if (
      Number.isNaN(scheduledAt.getTime()) ||
      scheduledAt.getTime() <= currentTime
    ) {
      throw new BadRequestException(
        'Appointment must be scheduled in the future',
      );
    }
    if (scheduledAt.getTime() > currentTime + 2 * 365 * 24 * 60 * 60 * 1_000) {
      throw new BadRequestException(
        'Appointment cannot be scheduled more than two years ahead',
      );
    }
    const claim = await this.prisma.claim.findFirst({
      where: { id: claimId, organizationId },
    });
    if (!claim) {
      throw new NotFoundException('Claim not found');
    }
    if (!SCHEDULABLE_STATUSES.includes(claim.status)) {
      throw new ConflictException(
        'Appointment cannot be scheduled for this claim status',
      );
    }

    return this.prisma.$transaction(async (transaction) => {
      const changed = await transaction.claim.updateMany({
        where: {
          id: claimId,
          organizationId,
          status: claim.status,
          revision: claim.revision,
        },
        data: {
          scheduledAt,
          lastActivityAt: new Date(),
          revision: { increment: 1 },
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException('Claim was modified concurrently');
      }
      await transaction.claimEvent.create({
        data: {
          organizationId,
          claimId,
          actorUserId,
          type: ClaimEventType.APPOINTMENT_SCHEDULED,
          visibility: ClaimEventVisibility.TENANT,
          message: `Rendez-vous planifié le ${scheduledAt.toLocaleString(
            'fr-TN',
            { timeZone: 'Africa/Tunis' },
          )}.`,
          metadata: { scheduledAt: scheduledAt.toISOString() },
        },
      });
      await this.audit.record(
        {
          organizationId,
          actorUserId,
          action: 'CLAIM_APPOINTMENT_SCHEDULED',
          entityType: 'Claim',
          entityId: claimId,
          metadata: { scheduledAt: scheduledAt.toISOString() },
        },
        transaction,
      );
      return transaction.claim.findFirstOrThrow({
        where: { id: claimId, organizationId },
        include: {
          lease: {
            include: {
              property: { include: { building: true, floor: true } },
            },
          },
          tenant: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          assignedTo: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      });
    });
  }
}
