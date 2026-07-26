import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { CurrentUser } from '../../common/security/decorators/current-user.decorator';
import { Roles } from '../../common/security/decorators/roles.decorator';
import { AiQueueService, EnqueueTriageResult } from './ai-queue.service';
import {
  AiReviewDecision,
  ReviewAiSuggestionDto,
} from './dto/review-ai-suggestion.dto';

@ApiTags('ai')
@Controller('ai')
export class AiController {
  constructor(private readonly aiQueue: AiQueueService) {}

  @Post('claims/:claimId/triage')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ ai: { limit: 6, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Queue supervised AI claim triage with deterministic fallback',
  })
  enqueueClaimTriage(
    @CurrentUser() user: AuthPrincipal,
    @Param('claimId', ParseUUIDPipe) claimId: string,
  ): Promise<EnqueueTriageResult> {
    return this.aiQueue.enqueueClaimTriage(user, claimId);
  }

  @Post('claims/:claimId/review')
  @Roles(UserRole.MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Accept, override or reject a generated claim suggestion',
  })
  reviewClaimTriage(
    @CurrentUser() user: AuthPrincipal,
    @Param('claimId', ParseUUIDPipe) claimId: string,
    @Body() dto: ReviewAiSuggestionDto,
  ): Promise<object> {
    return this.aiQueue.reviewClaimTriage(user, claimId, {
      decision: dto.decision as AiReviewDecision,
      priority: dto.priority,
    });
  }

  @Get('status')
  @Roles(UserRole.MANAGER)
  status(): Promise<object> {
    return this.aiQueue.status();
  }
}
