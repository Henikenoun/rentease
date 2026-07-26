import {
  IsDateString,
  IsNumber,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreatePaymentDto {
  @IsUUID()
  leaseId!: string;

  @IsString()
  @MaxLength(100)
  @Matches(/^[a-zA-Z0-9_.:-]+$/)
  idempotencyKey!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @IsDateString({ strict: true })
  dueAt!: string;
}
