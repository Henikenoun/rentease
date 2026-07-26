import {
  type ClaimTriageInput,
  type ClaimTriageProvider,
  type ClaimTriageResult,
} from "./claim-triage.types.js";
import { detectEmergency } from "./emergency-detector.js";

const categories: Array<[RegExp, ClaimTriageResult["category"]]> = [
  [/\b(eau|fuite|robinet|plomb|canalisation)\b/i, "PLOMBERIE"],
  [/\b(électr|electr|prise|courant|disjoncteur)\b/i, "ELECTRICITE"],
  [/\b(clim|climatisation|chaud|froid)\b/i, "CLIMATISATION"],
  [/\b(serrure|clé|clef|badge|accès|acces)\b/i, "ACCES"],
  [/\b(fissure|mur|plafond|structure)\b/i, "STRUCTURE"],
  [/\b(vol|intrusion|danger|sécur|secur)\b/i, "SECURITE"],
];

export class FallbackClaimTriageProvider implements ClaimTriageProvider {
  constructor(
    readonly name = "deterministic-fallback",
  ) {}

  async triage(input: ClaimTriageInput): Promise<ClaimTriageResult> {
    const content = `${input.title}\n${input.description}`;
    const emergency = detectEmergency(content).detected;
    const category =
      categories.find(([pattern]) => pattern.test(content))?.[1] ?? "AUTRE";
    const priority = emergency ? "EMERGENCY" : input.currentPriority;

    return {
      category,
      priority,
      summary: input.description.slice(0, 420),
      suggestedReply: emergency
        ? "Votre signalement indique un danger potentiel. Éloignez-vous de la zone concernée et contactez immédiatement les services d’urgence compétents. Un gestionnaire doit confirmer la prise en charge."
        : "Merci pour votre signalement. Nous avons bien enregistré votre demande. Un gestionnaire va vérifier les informations et vous confirmer la prochaine étape.",
      missingInformation: [],
      confidence: emergency ? 1 : 0.55,
      requiresEmergencyAction: emergency,
    };
  }
}
