import { ConfigService } from '@nestjs/config';
import {
  ChatConversation,
  ChatConversationStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { BusinessAssistantService } from './business-assistant.service';

describe('BusinessAssistantService', () => {
  it('returns current manager priorities without a model mutation', async () => {
    const prisma = {
      claim: { count: jest.fn().mockResolvedValue(0) },
      payment: { count: jest.fn().mockResolvedValue(0) },
      $transaction: jest
        .fn()
        .mockResolvedValue([8, 1, 3, 2, 4]),
    } as unknown as PrismaService;
    const config = {
      get: jest.fn(),
    } as unknown as ConfigService;
    const service = new BusinessAssistantService(prisma, config);
    const principal: AuthPrincipal = {
      organizationId: '90000000-0000-4000-8000-000000000001',
      userId: '10000000-0000-4000-8000-000000000001',
      role: UserRole.MANAGER,
      email: 'manager@rentease.tn',
    };
    const conversation: ChatConversation = {
      id: '80000000-0000-4000-8000-000000000001',
      organizationId: principal.organizationId,
      userId: principal.userId,
      leaseId: null,
      claimId: null,
      title: 'Priorités',
      status: ChatConversationStatus.OPEN,
      handoffRequestedAt: null,
      handoffResolvedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const answer = await service.answer(
      principal,
      conversation,
      'Quelles sont mes priorités du jour ?',
    );

    expect(answer.answer).toContain('8 réclamation(s) active(s)');
    expect(answer.answer).toContain('3 dossier(s) hors SLA');
    expect(answer.answer).toContain('4 paiement(s)');
    expect(answer.model).toBe('deterministic-business-rules-v1');
    expect(answer.citations.map((citation) => citation.type)).toEqual([
      'HELP',
      'CLAIM',
      'PAYMENT',
    ]);
    expect(answer.actions).toHaveLength(3);
  });
});
