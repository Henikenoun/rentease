import { BadRequestException } from '@nestjs/common';
import { LeaseStatus } from '@prisma/client';
import { LeaseStateMachine } from './lease-state-machine';

describe('LeaseStateMachine', () => {
  it.each([
    [LeaseStatus.DRAFT, LeaseStatus.ACTIVE],
    [LeaseStatus.DRAFT, LeaseStatus.CANCELLED],
    [LeaseStatus.ACTIVE, LeaseStatus.NOTICE],
    [LeaseStatus.NOTICE, LeaseStatus.ACTIVE],
    [LeaseStatus.NOTICE, LeaseStatus.ENDED],
    [LeaseStatus.ENDED, LeaseStatus.ARCHIVED],
    [LeaseStatus.CANCELLED, LeaseStatus.ARCHIVED],
  ])('allows %s -> %s', (from, to) => {
    expect(() => LeaseStateMachine.assertTransition(from, to)).not.toThrow();
  });

  it.each([
    [LeaseStatus.DRAFT, LeaseStatus.ENDED],
    [LeaseStatus.ACTIVE, LeaseStatus.ARCHIVED],
    [LeaseStatus.ENDED, LeaseStatus.ACTIVE],
    [LeaseStatus.ARCHIVED, LeaseStatus.ACTIVE],
  ])('rejects %s -> %s', (from, to) => {
    expect(() => LeaseStateMachine.assertTransition(from, to)).toThrow(
      BadRequestException,
    );
  });
});
