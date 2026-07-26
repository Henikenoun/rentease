import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  CreateSignatureEnvelope,
  SignatureEnvelope,
  SignatureProviderPort,
} from './signature-provider.port';

@Injectable()
export class InternalAcknowledgementProvider
  implements SignatureProviderPort
{
  async createEnvelope(
    _input: CreateSignatureEnvelope,
  ): Promise<SignatureEnvelope> {
    return {
      provider: 'internal-acknowledgement',
      externalRequestId: randomUUID(),
      legalEffect: 'ACKNOWLEDGEMENT_ONLY',
    };
  }
}
