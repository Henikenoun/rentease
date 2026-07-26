import { describe, expect, it } from "vitest";
import { loadEnvironment } from "../src/config/env.js";

const requiredEnvironment = {
  NODE_ENV: "development",
  DATABASE_URL: "postgresql://user:password@postgres:5432/rentease",
  REDIS_URL: "redis://:password@redis:6379/0",
} satisfies NodeJS.ProcessEnv;

describe("configuration du worker", () => {
  it("accepte une clé Gemini vide quand l'IA utilise le repli local", () => {
    const environment = loadEnvironment({
      ...requiredEnvironment,
      AI_ENABLED: "false",
      GEMINI_API_KEY: "",
    });

    expect(environment.AI_ENABLED).toBe(false);
    expect(environment.GEMINI_API_KEY).toBeUndefined();
  });

  it("refuse une clé Gemini manifestement invalide", () => {
    expect(() =>
      loadEnvironment({
        ...requiredEnvironment,
        AI_ENABLED: "true",
        GEMINI_API_KEY: "trop-courte",
      }),
    ).toThrow("GEMINI_API_KEY");
  });
});
