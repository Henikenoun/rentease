const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?<!\d)(?:\+?\d[\s.-]?){8,15}(?!\d)/g;
const LONG_NUMBER_PATTERN = /\b\d{8,}\b/g;
const UUID_PATTERN =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi;
const LABELED_NAME_PATTERN =
  /\b(?:nom|prénom|name|locataire|tenant)\s*[:=-]\s*[^\n,;]{2,80}/gi;
const LABELED_ADDRESS_PATTERN =
  /\b(?:adresse|address)\s*[:=-]\s*[^\n;]{4,160}/gi;

export function redactPersonalData(value: string): string {
  return value
    .replace(EMAIL_PATTERN, "[EMAIL_REDACTED]")
    .replace(UUID_PATTERN, "[INTERNAL_ID_REDACTED]")
    .replace(PHONE_PATTERN, "[PHONE_REDACTED]")
    .replace(LONG_NUMBER_PATTERN, "[IDENTIFIER_REDACTED]")
    .replace(LABELED_NAME_PATTERN, "[NAME_REDACTED]")
    .replace(LABELED_ADDRESS_PATTERN, "[ADDRESS_REDACTED]");
}
