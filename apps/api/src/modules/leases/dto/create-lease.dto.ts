import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';

export class CreateLeaseDto {
  @IsUUID()
  propertyId!: string;

  @IsUUID()
  tenantId!: string;

  @IsDateString({ strict: true })
  startsAt!: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString({ strict: true })
  endsAt?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  monthlyRent!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  depositAmount = 0;

  @Matches(/^[A-Z]{3}$/)
  currency = 'TND';
}
