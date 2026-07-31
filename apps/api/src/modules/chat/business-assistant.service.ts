import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import {
  ChatConversation,
  ClaimPriority,
  ClaimStatus,
  LeaseStatus,
  PaymentStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthPrincipal } from '../../common/security/auth-principal';

export interface AssistantCitation {
  type: 'LEASE' | 'CLAIM' | 'DOCUMENT' | 'PAYMENT' | 'HELP';
  id: string;
  label: string;
}

export interface AssistantAnswer {
  answer: string;
  citations: AssistantCitation[];
  model: string;
  actions: Array<{
    type: 'NAVIGATE';
    href: string;
    label: string;
  }>;
}

interface DeterministicAnswer {
  answer: string;
  citations: AssistantCitation[];
  actions: AssistantAnswer['actions'];
  mayRephrase: boolean;
}

@Injectable()
export class BusinessAssistantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async answer(
    principal: AuthPrincipal,
    conversation: ChatConversation,
    question: string,
  ): Promise<AssistantAnswer> {
    const deterministic = conversation.claimId
      ? await this.claimAnswer(principal, conversation.claimId)
      : conversation.leaseId
        ? await this.leaseAnswer(
            principal,
            conversation.leaseId,
            question,
          )
        : principal.role === UserRole.MANAGER
          ? await this.portfolioAnswer(principal, question)
          : this.generalAnswer(principal.role);
    if (!deterministic.mayRephrase) {
      return { ...deterministic, model: 'deterministic-business-rules-v1' };
    }
    const rewritten = await this.tryGeminiRewrite(deterministic.answer);
    return {
      ...deterministic,
      answer: rewritten.answer,
      model: rewritten.model,
    };
  }

  private async leaseAnswer(
    principal: AuthPrincipal,
    leaseId: string,
    question: string,
  ): Promise<DeterministicAnswer> {
    const lease = await this.prisma.lease.findFirstOrThrow({
      where: {
        id: leaseId,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? { tenantId: principal.userId }
          : {}),
      },
      include: {
        property: { select: { name: true, reference: true } },
        payments: {
          where: { status: PaymentStatus.PENDING },
          orderBy: { dueAt: 'asc' },
          take: 1,
        },
        _count: { select: { documents: true } },
      },
    });
    const normalized = question.toLocaleLowerCase('fr');
    const citations: AssistantCitation[] = [
      { type: 'LEASE', id: lease.id, label: 'Contrat locatif' },
    ];
    const actions = [
      {
        type: 'NAVIGATE' as const,
        href: '/espace/contrats',
        label: 'Ouvrir mes contrats',
      },
    ];
    if (/paiement|loyer|échéance|echeance/.test(normalized)) {
      const payment = lease.payments[0];
      if (!payment) {
        return {
          answer:
            'Aucune échéance de paiement en attente n’est enregistrée pour ce contrat.',
          citations,
          actions,
          mayRephrase: false,
        };
      }
      citations.push({
        type: 'PAYMENT',
        id: payment.id,
        label: 'Prochaine échéance',
      });
      return {
        answer: `La prochaine échéance enregistrée est de ${payment.amount.toFixed(2)} ${payment.currency}, exigible le ${this.date(payment.dueAt)}.`,
        citations,
        actions: [
          {
            type: 'NAVIGATE',
            href: '/espace/paiements',
            label: 'Voir les paiements',
          },
        ],
        mayRephrase: false,
      };
    }
    if (/document|pdf|contrat/.test(normalized)) {
      return {
        answer: `${lease._count.documents} document(s) sont actuellement rattachés au contrat du lot ${lease.property.reference}.`,
        citations: [
          ...citations,
          {
            type: 'DOCUMENT',
            id: lease.id,
            label: 'Documents du contrat',
          },
        ],
        actions,
        mayRephrase: false,
      };
    }
    return {
      answer: `Le contrat du lot ${lease.property.reference} est ${this.leaseStatus(lease.status)}. Il commence le ${this.date(lease.startsAt)}${lease.endsAt ? ` et se termine le ${this.date(lease.endsAt)}` : ', sans date de fin enregistrée'}.`,
      citations,
      actions,
      mayRephrase: false,
    };
  }

  private async claimAnswer(
    principal: AuthPrincipal,
    claimId: string,
  ): Promise<DeterministicAnswer> {
    const claim = await this.prisma.claim.findFirstOrThrow({
      where: {
        id: claimId,
        organizationId: principal.organizationId,
        ...(principal.role === UserRole.TENANT
          ? { tenantId: principal.userId }
          : {}),
      },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        lastActivityAt: true,
        assignedToId: true,
      },
    });
    const assignment = claim.assignedToId
      ? 'Un gestionnaire est assigné au dossier.'
      : 'Aucun gestionnaire n’est encore assigné au dossier.';
    return {
      answer: `La réclamation « ${claim.title} » est ${this.claimStatus(claim.status)}, avec une priorité ${this.claimPriority(claim.priority)}. Dernière activité le ${this.date(claim.lastActivityAt)}. ${assignment}`,
      citations: [
        {
          type: 'CLAIM',
          id: claim.id,
          label: 'Réclamation concernée',
        },
      ],
      actions: [
        {
          type: 'NAVIGATE',
          href: '/espace/reclamations',
          label: 'Ouvrir les réclamations',
        },
      ],
      mayRephrase: false,
    };
  }

  private async portfolioAnswer(
    principal: AuthPrincipal,
    question: string,
  ): Promise<DeterministicAnswer> {
    const activeStatuses = [
      ClaimStatus.OPEN,
      ClaimStatus.IN_PROGRESS,
      ClaimStatus.WAITING_TENANT,
    ];
    const currentTime = new Date();
    const [active, emergency, overdue, unassigned, overduePayments] =
      await this.prisma.$transaction([
        this.prisma.claim.count({
          where: {
            organizationId: principal.organizationId,
            status: { in: activeStatuses },
          },
        }),
        this.prisma.claim.count({
          where: {
            organizationId: principal.organizationId,
            status: { in: activeStatuses },
            priority: ClaimPriority.EMERGENCY,
          },
        }),
        this.prisma.claim.count({
          where: {
            organizationId: principal.organizationId,
            status: { in: activeStatuses },
            OR: [
              {
                firstRespondedAt: null,
                responseDueAt: { lt: currentTime },
              },
              { resolutionDueAt: { lt: currentTime } },
            ],
          },
        }),
        this.prisma.claim.count({
          where: {
            organizationId: principal.organizationId,
            status: { in: activeStatuses },
            assignedToId: null,
          },
        }),
        this.prisma.payment.count({
          where: {
            organizationId: principal.organizationId,
            status: PaymentStatus.PENDING,
            dueAt: { lt: currentTime },
          },
        }),
      ]);
    const normalizedQuestion = question.toLocaleLowerCase('fr');
    const focus = /paiement|loyer|impay/.test(normalizedQuestion)
      ? `Le point financier prioritaire est ${overduePayments} paiement(s) arrivé(s) à échéance.`
      : /r[ée]clamation|incident|urgence|priorit/.test(
            normalizedQuestion,
          )
        ? `Le point opérationnel prioritaire est ${emergency} urgence(s) et ${overdue} dossier(s) hors SLA.`
        : 'Voici les priorités calculées à partir des données actuelles.';
    return {
      answer: `${focus} Le portefeuille compte ${active} réclamation(s) active(s), dont ${emergency} urgente(s), ${overdue} en retard de prise en charge ou de résolution et ${unassigned} non assignée(s). ${overduePayments} paiement(s) en attente ont dépassé leur échéance. Ces indicateurs sont informatifs : aucune donnée n’a été modifiée.`,
      citations: [
        {
          type: 'HELP',
          id: 'manager-priorities-v1',
          label: 'Règles de priorisation RentEase',
        },
        {
          type: 'CLAIM',
          id: 'claims-supervision',
          label: 'Supervision des réclamations',
        },
        {
          type: 'PAYMENT',
          id: 'overdue-payments',
          label: 'Paiements échus en attente',
        },
      ],
      actions: [
        {
          type: 'NAVIGATE',
          href: '/espace/reclamations',
          label: 'Superviser les réclamations',
        },
        {
          type: 'NAVIGATE',
          href: '/espace/paiements',
          label: 'Voir les paiements',
        },
        {
          type: 'NAVIGATE',
          href: '/espace/tableau-de-bord',
          label: 'Ouvrir le tableau de bord',
        },
      ],
      mayRephrase: false,
    };
  }

  private generalAnswer(role: UserRole): DeterministicAnswer {
    return {
      answer:
        role === UserRole.MANAGER
          ? 'Je peux expliquer les échéances, contrats et réclamations à partir des données RentEase. Pour éviter toute action implicite, je propose uniquement des liens vers les écrans où vous gardez le contrôle.'
          : 'Je peux vous aider à retrouver une échéance, comprendre votre contrat ou suivre une réclamation. Mes réponses utilisent uniquement les informations auxquelles votre espace donne accès.',
      citations: [{ type: 'HELP', id: 'capabilities-v1', label: 'Aide RentEase' }],
      actions: [
        {
          type: 'NAVIGATE',
          href: '/espace/tableau-de-bord',
          label: 'Ouvrir le tableau de bord',
        },
      ],
      mayRephrase: true,
    };
  }

  private async tryGeminiRewrite(
    source: string,
  ): Promise<{ answer: string; model: string }> {
    const enabled = this.config.get<boolean>('CHAT_AI_ENABLED') ?? false;
    const apiKey = this.config.get<string>('GEMINI_API_KEY')?.trim();
    const model =
      this.config.get<string>('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
    if (!enabled || !apiKey) {
      return { answer: source, model: 'deterministic-business-rules-v1' };
    }
    const client = new GoogleGenAI({ apiKey });
    const timeoutMs =
      this.config.get<number>('AI_PROVIDER_TIMEOUT_MS') ?? 12_000;
    try {
      const response = await Promise.race([
        client.interactions.create({
          model,
          input: [
            'Reformule uniquement le texte entre BEGIN_FACTS et END_FACTS.',
            'N’ajoute aucun fait, chiffre, conseil juridique ou action.',
            'Réponds en français humain, en 70 mots maximum.',
            'BEGIN_FACTS',
            source,
            'END_FACTS',
          ].join('\n'),
        }),
        new Promise<never>((_resolve, reject) =>
          setTimeout(
            () => reject(new Error('Gemini rewrite timeout')),
            timeoutMs,
          ),
        ),
      ]);
      const candidate = response.output_text?.trim();
      if (
        !candidate ||
        candidate.length > 800 ||
        !this.sameNumericFacts(source, candidate)
      ) {
        return { answer: source, model: 'deterministic-business-rules-v1' };
      }
      return { answer: candidate, model: `gemini-rewrite:${model}` };
    } catch {
      return { answer: source, model: 'deterministic-business-rules-v1' };
    }
  }

  private sameNumericFacts(source: string, candidate: string): boolean {
    const facts = (value: string): string[] =>
      (value.match(/\d+(?:[.,]\d+)?/g) ?? []).sort();
    return JSON.stringify(facts(source)) === JSON.stringify(facts(candidate));
  }

  private date(value: Date): string {
    return new Intl.DateTimeFormat('fr-TN', {
      dateStyle: 'long',
      timeZone: 'UTC',
    }).format(value);
  }

  private leaseStatus(status: LeaseStatus): string {
    return (
      {
        DRAFT: 'en préparation',
        ACTIVE: 'actif',
        NOTICE: 'en préavis',
        ENDED: 'terminé',
        TERMINATED: 'résilié',
        CANCELLED: 'annulé',
        ARCHIVED: 'archivé',
      } satisfies Record<LeaseStatus, string>
    )[status];
  }

  private claimStatus(status: ClaimStatus): string {
    return (
      {
        OPEN: 'ouverte',
        IN_PROGRESS: 'en cours',
        WAITING_TENANT: 'en attente de votre retour',
        RESOLVED: 'résolue',
        CLOSED: 'fermée',
      } satisfies Record<ClaimStatus, string>
    )[status];
  }

  private claimPriority(priority: ClaimPriority): string {
    return (
      {
        LOW: 'basse',
        MEDIUM: 'moyenne',
        HIGH: 'haute',
        EMERGENCY: 'urgente',
      } satisfies Record<ClaimPriority, string>
    )[priority];
  }
}
