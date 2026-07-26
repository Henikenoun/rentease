// Keep this corpus byte-for-byte aligned with the API detector and its tests.
const DANGER_PATTERNS = [
  /\b(gaz|gas|odeur de gaz|fuite de gaz|gas leak)\b/i,
  /\b(incendie|fire|feu|smoke|fumée|flamme)\b/i,
  /(?:électrocut|electrocut|étincelles?|câble nu|cable nu|court[- ]circuit)/i,
  /\b(flood|inondation|eau monte|canalisation éclatée|canalisation eclatee)\b/i,
  /\b(person trapped|personne bloquée|personne bloquee|ascenseur bloqué|ascenseur bloque)\b/i,
  /(?:تسرب\s*غاز|حريق|دخان|صعق\s*كهربائي|فيضان|شخص\s*عالق|محاصر)/i,
];

export type EmergencyDetection = {
  detected: boolean;
  matchedRule?: string;
};

export function detectEmergency(text: string): EmergencyDetection {
  for (const pattern of DANGER_PATTERNS) {
    if (pattern.test(text)) {
      return { detected: true, matchedRule: pattern.source };
    }
  }

  return { detected: false };
}
