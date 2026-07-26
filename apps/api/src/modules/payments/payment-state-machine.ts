import { BadRequestException } from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';

const transitions: Readonly<Record<PaymentStatus, readonly PaymentStatus[]>> = {
  [PaymentStatus.PENDING]: [PaymentStatus.PAID, PaymentStatus.FAILED],
  [PaymentStatus.FAILED]: [PaymentStatus.PENDING, PaymentStatus.PAID],
  [PaymentStatus.PAID]: [PaymentStatus.REFUNDED],
  [PaymentStatus.REFUNDED]: [],
};

export class PaymentStateMachine {
  static assertTransition(from: PaymentStatus, to: PaymentStatus): void {
    if (!transitions[from].includes(to)) {
      throw new BadRequestException(
        `Payment transition ${from} -> ${to} is not allowed`,
      );
    }
  }
}
