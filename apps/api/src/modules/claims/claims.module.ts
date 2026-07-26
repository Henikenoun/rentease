import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { ClaimResolutionService } from './claim-resolution.service';
import { ClaimSchedulingService } from './claim-scheduling.service';
import { ClaimsController } from './claims.controller';
import { ClaimsService } from './claims.service';

@Module({
  imports: [AiModule],
  controllers: [ClaimsController],
  providers: [
    ClaimsService,
    ClaimResolutionService,
    ClaimSchedulingService,
  ],
})
export class ClaimsModule {}
