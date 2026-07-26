import { PrismaClient } from "@prisma/client";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { loadEnvironment } from "./config/env.js";
import {
  ClaimTriageProcessor,
  type ClaimTriageJobData,
} from "./jobs/claim-triage.processor.js";
import { reserveDailyAiRequest } from "./ai/daily-request-limit.js";
import { logger } from "./observability/logger.js";

const environment = loadEnvironment();
const prisma = new PrismaClient();
const redis = new Redis(environment.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
});
const processor = new ClaimTriageProcessor(
  prisma,
  environment,
  (organizationId) =>
    reserveDailyAiRequest(
      redis,
      organizationId,
      environment.AI_DAILY_REQUEST_LIMIT,
    ),
);
const worker = new Worker<ClaimTriageJobData>(
  "ai-assistance",
  async (job) => processor.process(job),
  {
    connection: redis,
    concurrency: environment.AI_WORKER_CONCURRENCY,
  },
);

worker.on("ready", () => {
  logger.info("Worker IA prêt", {
    queue: "ai-assistance",
    concurrency: environment.AI_WORKER_CONCURRENCY,
    provider:
      environment.AI_ENABLED &&
      environment.AI_PROVIDER === "gemini" &&
      environment.GEMINI_API_KEY
        ? "gemini"
        : "fallback",
  });
});

worker.on("completed", (job) => {
  logger.info("Triage terminé", { jobId: job.id });
});

worker.on("failed", (job, error) => {
  logger.error("Échec du triage", {
    jobId: job?.id,
    errorName: error.name,
    errorMessage: error.message,
  });
});

async function shutdown(signal: string): Promise<void> {
  logger.info("Arrêt gracieux demandé", { signal });
  await worker.close();
  await redis.quit();
  await prisma.$disconnect();
  process.exit(0);
}

process.once("SIGTERM", () => void shutdown("SIGTERM"));
process.once("SIGINT", () => void shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  logger.error("Promesse non gérée", {
    reason: reason instanceof Error ? reason.message : "unknown",
  });
});
