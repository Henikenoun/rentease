import { ClaimEventVisibility } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateClaimMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4_000)
  message!: string;

  @IsOptional()
  @IsEnum(ClaimEventVisibility)
  visibility: ClaimEventVisibility = ClaimEventVisibility.TENANT;
}
