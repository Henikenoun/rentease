import { z } from "zod";

export const claimPrioritySchema = z.enum([
  "LOW",
  "MEDIUM",
  "HIGH",
  "EMERGENCY",
]);

export const claimTriageResultSchema = z.object({
  category: z
    .enum([
      "PLOMBERIE",
      "ELECTRICITE",
      "CLIMATISATION",
      "SECURITE",
      "STRUCTURE",
      "ACCES",
      "AUTRE",
    ])
    .default("AUTRE"),
  priority: claimPrioritySchema,
  summary: z.string().trim().min(5).max(500),
  suggestedReply: z.string().trim().min(5).max(1_200),
  missingInformation: z.array(z.string().trim().min(2).max(160)).max(5),
  confidence: z.number().min(0).max(1),
  requiresEmergencyAction: z.boolean(),
});

export type ClaimTriageResult = z.infer<typeof claimTriageResultSchema>;

export type ClaimTriageInput = {
  title: string;
  description: string;
  propertyReference: string;
  currentPriority: z.infer<typeof claimPrioritySchema>;
};

export interface ClaimTriageProvider {
  readonly name: string;
  triage(input: ClaimTriageInput, signal: AbortSignal): Promise<ClaimTriageResult>;
}
