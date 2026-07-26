export const SIGNATURE_PROVIDER = Symbol('SIGNATURE_PROVIDER');

export interface CreateSignatureEnvelope {
  documentId: string;
  documentHash: string;
  participantUserIds: string[];
}

export interface SignatureEnvelope {
  provider: string;
  externalRequestId: string;
  legalEffect: 'ACKNOWLEDGEMENT_ONLY' | 'QUALIFIED_SIGNATURE';
}

export interface SignatureProviderPort {
  createEnvelope(input: CreateSignatureEnvelope): Promise<SignatureEnvelope>;
}
