import { ApiPropertyOptional } from '@nestjs/swagger';
import { ClaimPriority, ClaimStatus } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';

export class UpdateClaimDto {
  @ApiPropertyOptional({ enum: ClaimStatus })
  @IsOptional()
  @IsEnum(ClaimStatus)
  status?: ClaimStatus;

  @ApiPropertyOptional({ enum: ClaimPriority })
  @IsOptional()
  @IsEnum(ClaimPriority)
  priority?: ClaimPriority;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  revision?: number;
}
