import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  AI_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  GEMINI_API_KEY: z.string().min(20).optional(),
  AI_PROVIDER: z.enum(["gemini", "disabled"]).default("gemini"),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  AI_WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(2),
  AI_PROVIDER_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(3_000)
    .max(120_000)
    .default(12_000),
  AI_DAILY_REQUEST_LIMIT: z.coerce.number().int().min(1).max(100_000).default(200),
  AI_REDACTION_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
});

export type WorkerEnvironment = z.infer<typeof envSchema>;

export function loadEnvironment(
  source: NodeJS.ProcessEnv = process.env,
): WorkerEnvironment {
  const normalized = {
    ...source,
    GEMINI_API_KEY: source.GEMINI_API_KEY?.trim() || undefined,
    GEMINI_MODEL: source.GEMINI_MODEL ?? source.AI_MODEL,
    AI_PROVIDER_TIMEOUT_MS:
      source.AI_PROVIDER_TIMEOUT_MS ?? source.AI_TIMEOUT_MS,
  };
  const parsed = envSchema.safeParse(normalized);

  if (!parsed.success) {
    const fields = parsed.error.issues
      .map((issue) => issue.path.join("."))
      .filter(Boolean)
      .join(", ");
    throw new Error(`Configuration worker invalide: ${fields}`);
  }
  if (
    parsed.data.NODE_ENV === "production" &&
    !parsed.data.AI_REDACTION_ENABLED
  ) {
    throw new Error(
      "Configuration worker invalide: AI_REDACTION_ENABLED doit être activé en production",
    );
  }

  return parsed.data;
}
