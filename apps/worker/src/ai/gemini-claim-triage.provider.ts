import { GoogleGenAI } from "@google/genai";
import {
  claimTriageResultSchema,
  type ClaimTriageInput,
  type ClaimTriageProvider,
  type ClaimTriageResult,
} from "./claim-triage.types.js";
import { buildClaimTriagePrompt } from "./claim-triage.prompt.js";

const outputSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    category: {
      type: "string",
      enum: [
        "PLOMBERIE",
        "ELECTRICITE",
        "CLIMATISATION",
        "SECURITE",
        "STRUCTURE",
        "ACCES",
        "AUTRE",
      ],
    },
    priority: {
      type: "string",
      enum: ["LOW", "MEDIUM", "HIGH", "EMERGENCY"],
    },
    summary: { type: "string" },
    suggestedReply: { type: "string" },
    missingInformation: {
      type: "array",
      items: { type: "string" },
      maxItems: 5,
    },
    confidence: { type: "number", minimum: 0, maximum: 1 },
    requiresEmergencyAction: { type: "boolean" },
  },
  required: [
    "category",
    "priority",
    "summary",
    "suggestedReply",
    "missingInformation",
    "confidence",
    "requiresEmergencyAction",
  ],
} as const;

export class GeminiClaimTriageProvider implements ClaimTriageProvider {
  readonly name: string;
  private readonly client: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.client = new GoogleGenAI({ apiKey });
    this.name = `gemini:${model}`;
  }

  async triage(
    input: ClaimTriageInput,
    signal: AbortSignal,
  ): Promise<ClaimTriageResult> {
    if (signal.aborted) {
      throw signal.reason;
    }

    const response = await this.client.interactions.create({
      model: this.model,
      input: buildClaimTriagePrompt(input),
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: outputSchema,
      },
    });

    if (signal.aborted) {
      throw signal.reason;
    }

    if (!response.output_text) {
      throw new Error("Le fournisseur IA n'a retourné aucun contenu structuré");
    }

    return claimTriageResultSchema.parse(JSON.parse(response.output_text));
  }
}
