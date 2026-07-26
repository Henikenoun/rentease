import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { AiStatus, ClaimPriority, UserRole } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { EmergencyDetector } from '../claims/emergency-detector';
import {
  AI_QUEUE_NAME,
  CLAIM_TRIAGE_CONTRACT_VERSION,
  CLAIM_TRIAGE_JOB,
  ClaimTriageJobPayload,
} from './ai.constants';
import {
  AiReviewDecision,
  ReviewAiSuggestionDto,
} from './dto/review-ai-suggestion.dto';

export interface EnqueueTriageResult {
  enqueued: boolean;
  jobId?: string;
  mode: 'QUEUED' | 'DEGRADED';
  workerAvailable: boolean;
  fallback: {
    priority: ClaimPriority;
    requiresEmergencyAction: boolean;
    message: string;
  };
}

@Injectable()
export class AiQueueService {
  constructor(
    @InjectQueue(AI_QUEUE_NAME)
    private readonly queue: Queue<ClaimTriageJobPayload>,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async enqueueClaimTriage(
    principal: AuthPrincipal,
    claimId: string,
  ): Promise<EnqueueTriageResult> {
    const claim = await this.prisma.claim.findFirst({
      where: {
        id: claimId,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? { tenantId: principal.userId }
          : {}),
      },
    });
    if (!claim) {
      throw new NotFoundException('Claim not found');
    }
    if (
      claim.aiStatus === AiStatus.QUEUED ||
      claim.aiStatus === AiStatus.PROCESSING
    ) {
      throw new ConflictException('AI triage is already pending');
    }
    if (
      claim.aiStatus === AiStatus.COMPLETED &&
      claim.aiReviewDecision === null
    ) {
      throw new ConflictException(
        'The existing AI suggestion must be reviewed first',
      );
    }

    const safety = EmergencyDetector.analyze(
      `${claim.title} ${claim.description}`,
    );
    const fallback = {
      priority: safety.requiresEmergencyAction
        ? ClaimPriority.EMERGENCY
        : claim.priority,
      requiresEmergencyAction: safety.requiresEmergencyAction,
      message: safety.requiresEmergencyAction
        ? 'Danger potentiel détecté. Contactez les services d’urgence appropriés et faites valider le dossier par un humain.'
        : 'Triage IA indisponible ou en attente. Le gestionnaire conserve la décision.',
    };
    const requestVersion = claim.aiRequestVersion + 1;
    const payload: ClaimTriageJobPayload = {
      claimId: claim.id,
      organizationId: principal.organizationId,
      requestedById: principal.userId,
      requestVersion,
    };
    const jobId = `claim-${claim.id}-triage-${CLAIM_TRIAGE_CONTRACT_VERSION}-${requestVersion}`;

    await this.prisma.$transaction(async (transaction) => {
      const reserved = await transaction.claim.updateMany({
        where: {
          id: claim.id,
          organizationId: principal.organizationId,
          aiStatus: claim.aiStatus,
          aiRequestVersion: claim.aiRequestVersion,
        },
        data: {
          aiStatus: AiStatus.QUEUED,
          aiRequestVersion: { increment: 1 },
          aiProcessingJobId: null,
          aiProcessingStartedAt: null,
          priority: fallback.priority,
          aiProvider: null,
          aiCategory: null,
          aiSummary: null,
          aiSuggestedPriority: null,
          aiSuggestedReply: null,
          aiMissingInformation: undefined,
          aiRequiresEmergencyAction: fallback.requiresEmergencyAction,
          aiReviewDecision: null,
          aiReviewedAt: null,
          aiConfidence: null,
        },
      });
      if (reserved.count !== 1) {
        throw new ConflictException('AI triage was requested concurrently');
      }
      await transaction.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'CLAIM_AI_TRIAGE_RESERVED',
          entityType: 'Claim',
          entityId: claim.id,
          metadata: {
            jobId,
            requestVersion,
            emergency: fallback.requiresEmergencyAction,
          },
        },
      });
    });

    try {
      const timeout = this.config.getOrThrow<number>('AI_QUEUE_TIMEOUT_MS');
      const job = await this.queue.add(CLAIM_TRIAGE_JOB, payload, {
        jobId,
      });
      const workerAvailable = await this.hasWorker(timeout);
      return {
        enqueued: true,
        jobId: job.id === undefined ? undefined : String(job.id),
        mode: workerAvailable ? 'QUEUED' : 'DEGRADED',
        workerAvailable,
        fallback,
      };
    } catch {
      await this.prisma.$transaction(async (transaction) => {
        await transaction.claim.updateMany({
          where: {
            id: claim.id,
            organizationId: principal.organizationId,
            aiRequestVersion: requestVersion,
            aiStatus: AiStatus.QUEUED,
          },
          data: { aiStatus: AiStatus.FAILED },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: principal.organizationId,
            actorUserId: principal.userId,
            action: 'CLAIM_AI_TRIAGE_DEGRADED',
            entityType: 'Claim',
            entityId: claim.id,
            metadata: {
              jobId,
              requestVersion,
              emergency: fallback.requiresEmergencyAction,
            },
          },
        });
      });
      return {
        enqueued: false,
        mode: 'DEGRADED',
        workerAvailable: false,
        fallback,
      };
    }
  }

  async status(): Promise<{
    queue: string;
    available: boolean;
    workers: number;
  }> {
    try {
      const workers = await this.withTimeout(
        this.queue.getWorkers(),
        this.config.getOrThrow<number>('AI_QUEUE_TIMEOUT_MS'),
      );
      return {
        queue: AI_QUEUE_NAME,
        available: workers.length > 0,
        workers: workers.length,
      };
    } catch {
      return { queue: AI_QUEUE_NAME, available: false, workers: 0 };
    }
  }

  async reviewClaimTriage(
    principal: AuthPrincipal,
    claimId: string,
    dto: ReviewAiSuggestionDto,
  ): Promise<object> {
    const claim = await this.prisma.claim.findFirst({
      where: {
        id: claimId,
        organizationId: principal.organizationId,
        aiStatus: AiStatus.COMPLETED,
      },
    });
    if (!claim) {
      throw new NotFoundException('Completed AI suggestion not found');
    }
    if (claim.aiReviewDecision) {
      throw new ConflictException('AI suggestion was already reviewed');
    }
    if (
      dto.decision === AiReviewDecision.REJECT &&
      dto.priority !== undefined
    ) {
      throw new BadRequestException(
        'A rejected suggestion cannot override priority',
      );
    }
    const acceptedPriority =
      dto.decision === AiReviewDecision.ACCEPT
        ? (dto.priority ?? claim.aiSuggestedPriority)
        : undefined;
    if (
      dto.decision === AiReviewDecision.ACCEPT &&
      acceptedPriority === undefined
    ) {
      throw new ConflictException('No suggested priority to accept');
    }

    return this.prisma.$transaction(async (transaction) => {
      const reviewedAt = new Date();
      const changed = await transaction.claim.updateMany({
        where: {
          id: claim.id,
          organizationId: principal.organizationId,
          aiReviewDecision: null,
          aiStatus: AiStatus.COMPLETED,
          aiRequestVersion: claim.aiRequestVersion,
        },
        data: {
          ...(acceptedPriority
            ? { priority: acceptedPriority }
            : {}),
          aiReviewDecision: dto.decision,
          aiReviewedAt: reviewedAt,
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException('AI suggestion was reviewed concurrently');
      }
      await transaction.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: `CLAIM_AI_SUGGESTION_${dto.decision}`,
          entityType: 'Claim',
          entityId: claim.id,
          metadata: {
            suggestedPriority: claim.aiSuggestedPriority,
            appliedPriority: acceptedPriority,
            humanReview: true,
          },
        },
      });
      return transaction.claim.findFirstOrThrow({
        where: { id: claim.id, organizationId: principal.organizationId },
      });
    });
  }

  private async hasWorker(timeout: number): Promise<boolean> {
    try {
      const workers = await this.withTimeout(this.queue.getWorkers(), timeout);
      return workers.length > 0;
    } catch {
      return false;
    }
  }

  private async withTimeout<T>(
    operation: Promise<T>,
    timeoutMs: number,
  ): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Operation timed out')), timeoutMs);
    });
    try {
      return await Promise.race([operation, timeout]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }
}
