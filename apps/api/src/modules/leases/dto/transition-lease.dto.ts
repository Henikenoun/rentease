import { ApiProperty } from '@nestjs/swagger';
import { LeaseStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class TransitionLeaseDto {
  @ApiProperty({
    enum: [
      LeaseStatus.ACTIVE,
      LeaseStatus.NOTICE,
      LeaseStatus.ENDED,
      LeaseStatus.CANCELLED,
      LeaseStatus.ARCHIVED,
    ],
  })
  @IsEnum(LeaseStatus)
  status!: LeaseStatus;
}
