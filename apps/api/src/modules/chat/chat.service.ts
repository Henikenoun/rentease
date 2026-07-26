import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ClaimEventType,
  ClaimEventVisibility,
  ChatMessageRole,
  ChatMessageStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';
import { BusinessAssistantService } from './business-assistant.service';
import { CreateChatConversationDto } from './dto/create-chat-conversation.dto';
import { CreateChatMessageDto } from './dto/create-chat-message.dto';
import { RequestChatHandoffDto } from './dto/request-chat-handoff.dto';

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assistant: BusinessAssistantService,
    private readonly audit: AuditService,
  ) {}

  async createConversation(
    principal: AuthPrincipal,
    dto: CreateChatConversationDto,
  ): Promise<object> {
    if (dto.leaseId && dto.claimId) {
      throw new BadRequestException(
        'A conversation can target one business context only',
      );
    }
    await this.assertContextAccess(principal, dto.leaseId, dto.claimId);
    return this.prisma.$transaction(async (transaction) => {
      const conversation = await transaction.chatConversation.create({
        data: {
          organizationId: principal.organizationId,
          userId: principal.userId,
          leaseId: dto.leaseId,
          claimId: dto.claimId,
          title: dto.title?.trim(),
        },
      });
      await this.audit.record(
        {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'CHAT_CONVERSATION_CREATED',
          entityType: 'ChatConversation',
          entityId: conversation.id,
          metadata: {
            leaseId: dto.leaseId ?? null,
            claimId: dto.claimId ?? null,
          },
        },
        transaction,
      );
      return conversation;
    });
  }

  listConversations(principal: AuthPrincipal): Promise<object[]> {
    return this.prisma.chatConversation.findMany({
      where: {
        organizationId: principal.organizationId,
        userId: principal.userId,
      },
      include: {
        _count: { select: { messages: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            role: true,
            status: true,
            content: true,
            createdAt: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async listMessages(
    principal: AuthPrincipal,
    conversationId: string,
  ): Promise<object[]> {
    await this.findOwnedConversation(principal, conversationId);
    return this.prisma.chatMessage.findMany({
      where: {
        organizationId: principal.organizationId,
        conversationId,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async addMessage(
    principal: AuthPrincipal,
    conversationId: string,
    dto: CreateChatMessageDto,
  ): Promise<object> {
    const conversation = await this.findOwnedConversation(
      principal,
      conversationId,
      true,
    );
    if (dto.clientRequestId) {
      const existing = await this.prisma.chatMessage.findFirst({
        where: {
          organizationId: principal.organizationId,
          conversationId,
          clientRequestId: dto.clientRequestId,
          role: ChatMessageRole.USER,
        },
      });
      if (existing) {
        const messages = await this.listMessages(principal, conversationId);
        return { idempotentReplay: true, messages };
      }
    }

    let userMessageId: string;
    let assistantMessageId: string;
    try {
      const reserved = await this.prisma.$transaction(async (transaction) => {
        const userMessage = await transaction.chatMessage.create({
          data: {
            organizationId: principal.organizationId,
            conversationId,
            authorUserId: principal.userId,
            clientRequestId: dto.clientRequestId,
            role: ChatMessageRole.USER,
            status: ChatMessageStatus.COMPLETED,
            content: dto.content.trim(),
          },
        });
        const assistantMessage = await transaction.chatMessage.create({
          data: {
            organizationId: principal.organizationId,
            conversationId,
            role: ChatMessageRole.ASSISTANT,
            status: ChatMessageStatus.QUEUED,
            content: 'Préparation de la réponse métier…',
            promptVersion: 'business-assistant-v1',
          },
        });
        await transaction.chatConversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() },
        });
        return { userMessage, assistantMessage };
      });
      userMessageId = reserved.userMessage.id;
      assistantMessageId = reserved.assistantMessage.id;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        dto.clientRequestId
      ) {
        return {
          idempotentReplay: true,
          messages: await this.listMessages(principal, conversationId),
        };
      }
      throw error;
    }

    let answer;
    try {
      answer = await this.assistant.answer(
        principal,
        conversation,
        dto.content,
      );
    } catch {
      const assistantMessage = await this.prisma.$transaction(
        async (transaction) => {
          const failed = await transaction.chatMessage.update({
            where: { id: assistantMessageId },
            data: {
              status: ChatMessageStatus.FAILED,
              content:
                'Je ne peux pas préparer la réponse pour le moment. Vos données n’ont pas été modifiées ; vous pouvez réessayer.',
              model: 'deterministic-business-rules-v1',
              errorCode: 'ASSISTANT_UNAVAILABLE',
            },
          });
          await this.audit.record(
            {
              organizationId: principal.organizationId,
              actorUserId: principal.userId,
              action: 'CHAT_ANSWER_FAILED',
              entityType: 'ChatConversation',
              entityId: conversationId,
              metadata: {
                userMessageId,
                assistantMessageId,
                errorCode: 'ASSISTANT_UNAVAILABLE',
                mutationAllowed: false,
              },
            },
            transaction,
          );
          return failed;
        },
      );
      return {
        userMessageId,
        assistantMessage,
        citations: [],
        actions: [],
        mutationPerformed: false,
        degraded: true,
      };
    }
    const assistantMessage = await this.prisma.$transaction(
      async (transaction) => {
        const updated = await transaction.chatMessage.update({
          where: { id: assistantMessageId },
          data: {
            status: ChatMessageStatus.COMPLETED,
            content: answer.answer,
            model: answer.model,
            citations:
              answer.citations as unknown as Prisma.InputJsonValue,
          },
        });
        await this.audit.record(
          {
            organizationId: principal.organizationId,
            actorUserId: principal.userId,
            action: 'CHAT_ANSWER_GENERATED',
            entityType: 'ChatConversation',
            entityId: conversationId,
            metadata: {
              userMessageId,
              assistantMessageId,
              model: answer.model,
              citationCount: answer.citations.length,
              mutationAllowed: false,
            },
          },
          transaction,
        );
        return updated;
      },
    );
    return {
      userMessageId,
      assistantMessage,
      citations: answer.citations,
      actions: answer.actions,
      mutationPerformed: false,
    };
  }

  async requestHandoff(
    principal: AuthPrincipal,
    conversationId: string,
    dto: RequestChatHandoffDto,
  ): Promise<object> {
    const conversation = await this.findOwnedConversation(
      principal,
      conversationId,
      true,
    );
    if (!conversation.claimId) {
      throw new BadRequestException(
        'Only a claim-linked conversation can be handed to a manager',
      );
    }
    const claimId = conversation.claimId;
    if (
      conversation.handoffRequestedAt &&
      !conversation.handoffResolvedAt
    ) {
      throw new ConflictException('Conversation is already handed off');
    }
    return this.prisma.$transaction(async (transaction) => {
      const requestedAt = new Date();
      const changed = await transaction.chatConversation.updateMany({
        where: {
          id: conversationId,
          organizationId: principal.organizationId,
          userId: principal.userId,
          updatedAt: conversation.updatedAt,
        },
        data: {
          handoffRequestedAt: requestedAt,
          handoffResolvedAt: null,
        },
      });
      if (changed.count !== 1) {
        throw new ConflictException(
          'Conversation was modified concurrently',
        );
      }
      await transaction.claimEvent.create({
        data: {
          organizationId: principal.organizationId,
          claimId,
          actorUserId: principal.userId,
          type: ClaimEventType.MESSAGE,
          visibility: ClaimEventVisibility.TENANT,
          message:
            dto.reason?.trim() ||
            'Le locataire demande la reprise de cette conversation par un gestionnaire.',
          metadata: {
            chatConversationId: conversationId,
            explicitHandoff: true,
          },
        },
      });
      await this.audit.record(
        {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'CHAT_HANDOFF_REQUESTED',
          entityType: 'ChatConversation',
          entityId: conversationId,
          metadata: { claimId },
        },
        transaction,
      );
      return {
        conversationId,
        claimId,
        requestedAt,
        explicitConsent: true,
      };
    });
  }

  listHandoffs(principal: AuthPrincipal): Promise<object[]> {
    if (principal.role !== UserRole.MANAGER) {
      throw new NotFoundException('Handoffs not found');
    }
    return this.prisma.chatConversation.findMany({
      where: {
        organizationId: principal.organizationId,
        claimId: { not: null },
        handoffRequestedAt: { not: null },
        handoffResolvedAt: null,
      },
      select: {
        id: true,
        title: true,
        handoffRequestedAt: true,
        user: {
          select: { id: true, firstName: true, lastName: true },
        },
        claim: {
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            assignedToId: true,
          },
        },
        messages: {
          select: {
            id: true,
            role: true,
            status: true,
            content: true,
            citations: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'asc' },
          take: 50,
        },
      },
      orderBy: { handoffRequestedAt: 'asc' },
    });
  }

  async resolveHandoff(
    principal: AuthPrincipal,
    conversationId: string,
    dto: RequestChatHandoffDto,
  ): Promise<object> {
    if (principal.role !== UserRole.MANAGER) {
      throw new NotFoundException('Handoff not found');
    }
    const conversation = await this.prisma.chatConversation.findFirst({
      where: {
        id: conversationId,
        organizationId: principal.organizationId,
        claimId: { not: null },
        handoffRequestedAt: { not: null },
        handoffResolvedAt: null,
      },
    });
    if (!conversation?.claimId) {
      throw new NotFoundException('Handoff not found');
    }
    return this.prisma.$transaction(async (transaction) => {
      const resolvedAt = new Date();
      await transaction.chatConversation.update({
        where: { id: conversationId },
        data: { handoffResolvedAt: resolvedAt },
      });
      await transaction.claimEvent.create({
        data: {
          organizationId: principal.organizationId,
          claimId: conversation.claimId!,
          actorUserId: principal.userId,
          type: ClaimEventType.MESSAGE,
          visibility: ClaimEventVisibility.TENANT,
          message:
            dto.reason?.trim() ||
            'La reprise par un gestionnaire a été traitée.',
          metadata: {
            chatConversationId: conversationId,
            handoffResolved: true,
          },
        },
      });
      await this.audit.record(
        {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'CHAT_HANDOFF_RESOLVED',
          entityType: 'ChatConversation',
          entityId: conversationId,
          metadata: { claimId: conversation.claimId },
        },
        transaction,
      );
      return { conversationId, resolvedAt };
    });
  }

  private async findOwnedConversation(
    principal: AuthPrincipal,
    id: string,
    requireOpen = false,
  ) {
    const conversation = await this.prisma.chatConversation.findFirst({
      where: {
        id,
        organizationId: principal.organizationId,
        userId: principal.userId,
      },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    if (requireOpen && conversation.status !== 'OPEN') {
      throw new ConflictException('Conversation is closed');
    }
    return conversation;
  }

  private async assertContextAccess(
    principal: AuthPrincipal,
    leaseId?: string,
    claimId?: string,
  ): Promise<void> {
    if (leaseId) {
      const lease = await this.prisma.lease.count({
        where: {
          id: leaseId,
          organizationId: principal.organizationId,
          ...(principal.role === UserRole.TENANT
            ? { tenantId: principal.userId }
            : {}),
        },
      });
      if (lease !== 1) {
        throw new NotFoundException('Lease context not found');
      }
    }
    if (claimId) {
      const claim = await this.prisma.claim.count({
        where: {
          id: claimId,
          organizationId: principal.organizationId,
          ...(principal.role === UserRole.TENANT
            ? { tenantId: principal.userId }
            : {}),
        },
      });
      if (claim !== 1) {
        throw new NotFoundException('Claim context not found');
      }
    }
  }
}
