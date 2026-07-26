import { BadRequestException } from '@nestjs/common';
import { LeaseStatus } from '@prisma/client';

const transitions: Readonly<Record<LeaseStatus, readonly LeaseStatus[]>> = {
  [LeaseStatus.DRAFT]: [LeaseStatus.ACTIVE, LeaseStatus.CANCELLED],
  [LeaseStatus.ACTIVE]: [LeaseStatus.NOTICE, LeaseStatus.ENDED],
  [LeaseStatus.NOTICE]: [LeaseStatus.ACTIVE, LeaseStatus.ENDED],
  [LeaseStatus.ENDED]: [LeaseStatus.ARCHIVED],
  [LeaseStatus.CANCELLED]: [LeaseStatus.ARCHIVED],
  [LeaseStatus.ARCHIVED]: [],
};

export class LeaseStateMachine {
  static assertTransition(from: LeaseStatus, to: LeaseStatus): void {
    if (!transitions[from].includes(to)) {
      throw new BadRequestException(
        `Lease transition ${from} -> ${to} is not allowed`,
      );
    }
  }

  static canTransition(from: LeaseStatus, to: LeaseStatus): boolean {
    return transitions[from].includes(to);
  }
}
