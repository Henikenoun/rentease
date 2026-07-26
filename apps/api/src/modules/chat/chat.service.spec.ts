import { ChatConversationStatus, ChatMessageStatus, UserRole } from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { BusinessAssistantService } from './business-assistant.service';
import { ChatService } from './chat.service';

describe('ChatService', () => {
  const principal: AuthPrincipal = {
    organizationId: '90000000-0000-4000-8000-000000000001',
    userId: '10000000-0000-4000-8000-000000000002',
    role: UserRole.TENANT,
    email: 'locataire@rentease.tn',
  };
  const conversation = {
    id: '80000000-0000-4000-8000-000000000001',
    organizationId: principal.organizationId,
    userId: principal.userId,
    leaseId: null,
    claimId: null,
    title: 'Aide',
    status: ChatConversationStatus.OPEN,
    handoffRequestedAt: null,
    handoffResolvedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it('keeps a closed conversation readable', async () => {
    const messages = [{ id: '81000000-0000-4000-8000-000000000001' }];
    const prisma = {
      chatConversation: {
        findFirst: jest.fn().mockResolvedValue({
          ...conversation,
          status: ChatConversationStatus.CLOSED,
        }),
      },
      chatMessage: {
        findMany: jest.fn().mockResolvedValue(messages),
      },
    } as unknown as PrismaService;
    const service = new ChatService(
      prisma,
      {} as BusinessAssistantService,
      {} as AuditService,
    );

    await expect(
      service.listMessages(principal, conversation.id),
    ).resolves.toEqual(messages);
  });

  it('marks the reserved assistant message failed on answer error', async () => {
    const transaction = {
      chatMessage: {
        create: jest
          .fn()
          .mockResolvedValueOnce({ id: 'user-message' })
          .mockResolvedValueOnce({ id: 'assistant-message' }),
        update: jest.fn().mockResolvedValue({
          id: 'assistant-message',
          status: ChatMessageStatus.FAILED,
          errorCode: 'ASSISTANT_UNAVAILABLE',
        }),
      },
      chatConversation: {
        update: jest.fn().mockResolvedValue(conversation),
      },
    };
    const prisma = {
      chatConversation: {
        findFirst: jest.fn().mockResolvedValue(conversation),
      },
      chatMessage: { findFirst: jest.fn() },
      $transaction: jest.fn(
        async (work: (client: typeof transaction) => Promise<unknown>) =>
          work(transaction),
      ),
    } as unknown as PrismaService;
    const assistant = {
      answer: jest.fn().mockRejectedValue(new Error('provider unavailable')),
    } as unknown as BusinessAssistantService;
    const audit = {
      record: jest.fn().mockResolvedValue(undefined),
    } as unknown as AuditService;
    const service = new ChatService(prisma, assistant, audit);

    const result = (await service.addMessage(
      principal,
      conversation.id,
      { content: 'Quelles sont mes échéances ?' },
    )) as {
      degraded: boolean;
      assistantMessage: { status: ChatMessageStatus };
    };

    expect(result.degraded).toBe(true);
    expect(result.assistantMessage.status).toBe(ChatMessageStatus.FAILED);
    expect(transaction.chatMessage.update).toHaveBeenCalledWith({
      where: { id: 'assistant-message' },
      data: expect.objectContaining({
        status: ChatMessageStatus.FAILED,
        errorCode: 'ASSISTANT_UNAVAILABLE',
      }),
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CHAT_ANSWER_FAILED' }),
      transaction,
    );
  });
});
