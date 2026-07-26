import { ClaimStatus } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class TransitionClaimDto {
  @IsEnum(ClaimStatus)
  status!: ClaimStatus;

  @IsInt()
  @Min(0)
  revision!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  note?: string;
}
