export const AI_QUEUE_NAME = 'ai-assistance';
export const CLAIM_TRIAGE_JOB = 'claim-triage';
export const CLAIM_TRIAGE_CONTRACT_VERSION = 'v1';

export interface ClaimTriageJobPayload {
  claimId: string;
  organizationId: string;
  requestedById: string;
  requestVersion: number;
}
