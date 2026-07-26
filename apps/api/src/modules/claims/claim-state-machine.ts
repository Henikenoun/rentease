import { BadRequestException } from '@nestjs/common';
import { ClaimStatus } from '@prisma/client';

const transitions: Readonly<Record<ClaimStatus, readonly ClaimStatus[]>> = {
  [ClaimStatus.OPEN]: [
    ClaimStatus.IN_PROGRESS,
    ClaimStatus.WAITING_TENANT,
    ClaimStatus.RESOLVED,
  ],
  [ClaimStatus.IN_PROGRESS]: [
    ClaimStatus.WAITING_TENANT,
    ClaimStatus.RESOLVED,
  ],
  [ClaimStatus.WAITING_TENANT]: [
    ClaimStatus.IN_PROGRESS,
    ClaimStatus.RESOLVED,
  ],
  [ClaimStatus.RESOLVED]: [ClaimStatus.IN_PROGRESS, ClaimStatus.CLOSED],
  [ClaimStatus.CLOSED]: [],
};

export class ClaimStateMachine {
  static assertTransition(from: ClaimStatus, to: ClaimStatus): void {
    if (!transitions[from].includes(to)) {
      throw new BadRequestException(
        `Claim transition ${from} -> ${to} is not allowed`,
      );
    }
  }
}
