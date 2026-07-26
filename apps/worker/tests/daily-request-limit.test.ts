import type { Redis } from "ioredis";
import { describe, expect, it, vi } from "vitest";
import { reserveDailyAiRequest } from "../src/ai/daily-request-limit.js";

describe("plafond journalier IA", () => {
  it("autorise jusqu'à la limite et initialise l'expiration", async () => {
    const redis = {
      incr: vi.fn().mockResolvedValue(1),
      expire: vi.fn().mockResolvedValue(1),
    } as unknown as Redis;

    await expect(
      reserveDailyAiRequest(
        redis,
        "org-demo",
        2,
        new Date("2026-07-26T08:00:00Z"),
      ),
    ).resolves.toBe(true);
    expect(redis.incr).toHaveBeenCalledWith(
      "rentease:ai-requests:org-demo:2026-07-26",
    );
    expect(redis.expire).toHaveBeenCalledOnce();
  });

  it("refuse proprement au-delà de la limite", async () => {
    const redis = {
      incr: vi.fn().mockResolvedValue(3),
      expire: vi.fn(),
    } as unknown as Redis;

    await expect(
      reserveDailyAiRequest(redis, "org-demo", 2),
    ).resolves.toBe(false);
    expect(redis.expire).not.toHaveBeenCalled();
  });
});
