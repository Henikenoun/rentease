import { AiStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { aiStatusAfterFailure } from "../src/jobs/claim-triage.processor.js";

describe("reprises du triage", () => {
  it("remet la demande en file tant que des tentatives restent", () => {
    expect(aiStatusAfterFailure(0, 3)).toBe(AiStatus.QUEUED);
    expect(aiStatusAfterFailure(1, 3)).toBe(AiStatus.QUEUED);
  });

  it("marque l'échec uniquement après la dernière tentative", () => {
    expect(aiStatusAfterFailure(2, 3)).toBe(AiStatus.FAILED);
    expect(aiStatusAfterFailure(0, undefined)).toBe(AiStatus.FAILED);
  });
});
