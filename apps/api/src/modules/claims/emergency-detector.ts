// Keep this corpus byte-for-byte aligned with the worker detector and its tests.
const DANGER_PATTERNS = [
  /\b(gaz|gas|odeur de gaz|fuite de gaz|gas leak)\b/i,
  /\b(incendie|fire|feu|smoke|fumée|flamme)\b/i,
  /(?:électrocut|electrocut|étincelles?|câble nu|cable nu|court[- ]circuit)/i,
  /\b(flood|inondation|eau monte|canalisation éclatée|canalisation eclatee)\b/i,
  /\b(person trapped|personne bloquée|personne bloquee|ascenseur bloqué|ascenseur bloque)\b/i,
  /(?:تسرب\s*غاز|حريق|دخان|صعق\s*كهربائي|فيضان|شخص\s*عالق|محاصر)/i,
];

export interface SafetyTriage {
  requiresEmergencyAction: boolean;
  matchedTerms: string[];
}

export class EmergencyDetector {
  static analyze(input: string): SafetyTriage {
    const normalized = input.normalize('NFKC').toLocaleLowerCase();
    const matchedTerms = DANGER_PATTERNS.filter((pattern) =>
      pattern.test(normalized),
    ).map((pattern) => pattern.source);
    return {
      requiresEmergencyAction: matchedTerms.length > 0,
      matchedTerms,
    };
  }
}
