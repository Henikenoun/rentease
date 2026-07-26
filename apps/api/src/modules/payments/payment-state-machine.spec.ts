import { BadRequestException } from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import { PaymentStateMachine } from './payment-state-machine';

describe('PaymentStateMachine', () => {
  it.each([
    [PaymentStatus.PENDING, PaymentStatus.PAID],
    [PaymentStatus.PENDING, PaymentStatus.FAILED],
    [PaymentStatus.FAILED, PaymentStatus.PENDING],
    [PaymentStatus.PAID, PaymentStatus.REFUNDED],
  ])('allows %s -> %s', (from, to) => {
    expect(() => PaymentStateMachine.assertTransition(from, to)).not.toThrow();
  });

  it('keeps refunded payments terminal', () => {
    expect(() =>
      PaymentStateMachine.assertTransition(
        PaymentStatus.REFUNDED,
        PaymentStatus.PENDING,
      ),
    ).toThrow(BadRequestException);
  });
});
