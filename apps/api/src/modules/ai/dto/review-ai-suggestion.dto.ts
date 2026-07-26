import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ClaimPriority } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';

export enum AiReviewDecision {
  ACCEPT = 'ACCEPT',
  REJECT = 'REJECT',
}

export class ReviewAiSuggestionDto {
  @ApiProperty({ enum: AiReviewDecision })
  @IsEnum(AiReviewDecision)
  decision!: AiReviewDecision;

  @ApiPropertyOptional({
    enum: ClaimPriority,
    description:
      'Optional manager override. Used only when accepting the suggestion.',
  })
  @IsOptional()
  @IsEnum(ClaimPriority)
  priority?: ClaimPriority;
}
