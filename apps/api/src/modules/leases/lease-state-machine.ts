import { BadRequestException } from '@nestjs/common';
import { LeaseStatus } from '@prisma/client';

/**
 * BES-07 : la résiliation anticipée (`TERMINATED`) est une sortie distincte de
 * la fin de terme (`ENDED`). Un bail actif ou en préavis peut être résilié ;
 * un bail résilié ne peut plus que rejoindre les archives.
 */
const transitions: Readonly<Record<LeaseStatus, readonly LeaseStatus[]>> = {
  [LeaseStatus.DRAFT]: [LeaseStatus.ACTIVE, LeaseStatus.CANCELLED],
  [LeaseStatus.ACTIVE]: [
    LeaseStatus.NOTICE,
    LeaseStatus.ENDED,
    LeaseStatus.TERMINATED,
  ],
  [LeaseStatus.NOTICE]: [
    LeaseStatus.ACTIVE,
    LeaseStatus.ENDED,
    LeaseStatus.TERMINATED,
  ],
  [LeaseStatus.ENDED]: [LeaseStatus.ARCHIVED],
  [LeaseStatus.TERMINATED]: [LeaseStatus.ARCHIVED],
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
