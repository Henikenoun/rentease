import type { Redis } from "ioredis";

const COUNTER_TTL_SECONDS = 48 * 60 * 60;

export async function reserveDailyAiRequest(
  redis: Redis,
  organizationId: string,
  limit: number,
  now: Date = new Date(),
): Promise<boolean> {
  const day = now.toISOString().slice(0, 10);
  const key = `rentease:ai-requests:${organizationId}:${day}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, COUNTER_TTL_SECONDS);
  }
  return count <= limit;
}
