import { createHash } from "node:crypto";
import { AiStatus, ClaimPriority, PrismaClient } from "@prisma/client";
import type { Job } from "bullmq";
import type { WorkerEnvironment } from "../config/env.js";
import type {
  ClaimTriageInput,
  ClaimTriageProvider,
} from "../ai/claim-triage.types.js";
import { CLAIM_TRIAGE_PROMPT_VERSION } from "../ai/claim-triage.prompt.js";
import { detectEmergency } from "../ai/emergency-detector.js";
import { FallbackClaimTriageProvider } from "../ai/fallback-claim-triage.provider.js";
import { GeminiClaimTriageProvider } from "../ai/gemini-claim-triage.provider.js";
import { redactPersonalData } from "../ai/pii-redactor.js";

export type ClaimTriageJobData = {
  claimId: string;
  organizationId: string;
  requestedById: string;
  requestVersion: number;
};

export function aiStatusAfterFailure(
  attemptsMade: number,
  configuredAttempts: number | undefined,
): AiStatus {
  const totalAttempts = Math.max(1, configuredAttempts ?? 1);
  return attemptsMade + 1 >= totalAttempts
    ? AiStatus.FAILED
    : AiStatus.QUEUED;
}

export class ClaimTriageProcessor {
  private readonly fallback = new FallbackClaimTriageProvider();

  constructor(
    private readonly prisma: PrismaClient,
    private readonly environment: WorkerEnvironment,
    private readonly reserveAiRequest: (
      organizationId: string,
    ) => Promise<boolean> = async () => true,
  ) {}

  async process(job: Job<ClaimTriageJobData>): Promise<void> {
    const { claimId, organizationId, requestedById, requestVersion } = job.data;
    const claim = await this.prisma.claim.findFirst({
      where: { id: claimId, organizationId, aiRequestVersion: requestVersion },
      include: { lease: { include: { property: true } } },
    });

    if (!claim) {
      return;
    }

    const processingJobId = String(
      job.id ?? `claim-${claimId}-triage-${requestVersion}`,
    );
    const acquired = await this.prisma.claim.updateMany({
      where: {
        id: claim.id,
        organizationId,
        aiRequestVersion: requestVersion,
        OR: [
          { aiStatus: AiStatus.QUEUED },
          {
            aiStatus: AiStatus.PROCESSING,
            aiProcessingJobId: processingJobId,
          },
        ],
      },
      data: {
        aiStatus: AiStatus.PROCESSING,
        aiProcessingJobId: processingJobId,
        aiProcessingStartedAt: new Date(),
      },
    });
    if (acquired.count !== 1) {
      return;
    }

    const minimize = this.environment.AI_REDACTION_ENABLED
      ? redactPersonalData
      : (value: string) => value;
    const safeInput: ClaimTriageInput = {
      title: minimize(claim.title),
      description: minimize(claim.description),
      propertyReference: minimize(claim.lease.property.reference),
      currentPriority: claim.priority,
    };
    const emergency = detectEmergency(`${claim.title}\n${claim.description}`);
    const provider = await this.selectProvider(
      emergency.detected,
      organizationId,
    );
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(new Error("Délai IA dépassé")),
      this.environment.AI_PROVIDER_TIMEOUT_MS,
    );

    try {
      const result = await Promise.race([
        provider.triage(safeInput, controller.signal),
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener(
            "abort",
            () =>
              reject(
                controller.signal.reason instanceof Error
                  ? controller.signal.reason
                  : new Error("Délai IA dépassé"),
              ),
            { once: true },
          );
        }),
      ]);
      const confidence = emergency.detected ? 1 : result.confidence;
      const inputHash = createHash("sha256")
        .update(`${safeInput.title}\n${safeInput.description}`)
        .digest("hex");

      await this.prisma.$transaction(async (transaction) => {
        const completed = await transaction.claim.updateMany({
          where: {
            id: claim.id,
            organizationId,
            aiRequestVersion: requestVersion,
            aiStatus: AiStatus.PROCESSING,
            aiProcessingJobId: processingJobId,
          },
          data: {
            // Only the deterministic danger rule may change canonical priority.
            // Model output remains a suggestion until a manager reviews it.
            ...(emergency.detected
              ? { priority: ClaimPriority.EMERGENCY }
              : {}),
            aiStatus: AiStatus.COMPLETED,
            aiProvider: provider.name,
            aiCategory: result.category,
            aiSummary: result.summary,
            aiSuggestedPriority: result.priority,
            aiConfidence: confidence,
            aiSuggestedReply: result.suggestedReply,
            aiMissingInformation: result.missingInformation,
            aiRequiresEmergencyAction:
              emergency.detected || result.requiresEmergencyAction,
            aiReviewDecision: null,
            aiReviewedAt: null,
            aiProcessingJobId: null,
            aiProcessingStartedAt: null,
          },
        });
        if (completed.count !== 1) {
          throw new Error("Résultat IA obsolète ignoré");
        }
        await transaction.auditLog.create({
          data: {
            organizationId,
            actorUserId: requestedById,
            action: "CLAIM_AI_ASSISTED",
            entityType: "Claim",
            entityId: claim.id,
            metadata: {
              provider: provider.name,
              promptVersion: CLAIM_TRIAGE_PROMPT_VERSION,
              inputHash,
              emergencyRuleMatched: emergency.detected,
              humanReviewRequired: true,
              jobId: job.id,
              requestVersion,
            },
          },
        });
      });
    } catch (error) {
      const nextStatus = aiStatusAfterFailure(
        job.attemptsMade,
        job.opts.attempts,
      );
      await this.prisma.claim.updateMany({
        where: {
          id: claim.id,
          organizationId,
          aiRequestVersion: requestVersion,
          aiStatus: AiStatus.PROCESSING,
          aiProcessingJobId: processingJobId,
        },
        data: {
          aiStatus: nextStatus,
          aiProcessingJobId: null,
          aiProcessingStartedAt: null,
        },
      });
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  private async selectProvider(
    emergencyDetected: boolean,
    organizationId: string,
  ): Promise<ClaimTriageProvider> {
    if (
      emergencyDetected ||
      !this.environment.AI_ENABLED ||
      this.environment.AI_PROVIDER === "disabled" ||
      !this.environment.GEMINI_API_KEY
    ) {
      return this.fallback;
    }

    if (!(await this.reserveAiRequest(organizationId))) {
      return new FallbackClaimTriageProvider(
        "deterministic-daily-limit-fallback",
      );
    }

    return new GeminiClaimTriageProvider(
      this.environment.GEMINI_API_KEY,
      this.environment.GEMINI_MODEL,
    );
  }
}
