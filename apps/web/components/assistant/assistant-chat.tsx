"use client";

import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  FileSearch,
  History,
  MessageSquarePlus,
  Plus,
  Send,
  Sparkles,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AssistantMessage,
  type UiAssistantMessage,
} from "@/components/assistant/assistant-message";
import {
  ClaimConfirmationCard,
  type AssistantClaimDraft,
} from "@/components/assistant/claim-confirmation-card";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/workspace/page-header";
import { useApiResource } from "@/hooks/use-api-resource";
import { apiRequest } from "@/lib/api-client";
import { useAuth } from "@/providers/auth-provider";
import type {
  ApiAssistantConversation,
  ApiAssistantMessage,
  ApiClaim,
  ApiLease,
  PaginatedResponse,
} from "@/types/api";

interface AssistantReply {
  assistantMessage?: ApiAssistantMessage;
  messages?: ApiAssistantMessage[];
  citations?: NonNullable<ApiAssistantMessage["citations"]>;
  actions?: NonNullable<ApiAssistantMessage["actions"]>;
}

function now(): string {
  return new Date().toISOString();
}

function createTitle(description: string): string {
  const firstSentence = description
    .split(/[.!?\n]/)[0]
    ?.trim()
    .replace(/^j['’]ai\s+/i, "")
    .replace(/^il y a\s+/i, "");
  if (!firstSentence) return "Problème dans le logement";
  const compact = firstSentence.slice(0, 100);
  return compact.charAt(0).toUpperCase() + compact.slice(1);
}

function AssistantEvidence({
  citations = [],
  actions = [],
}: {
  citations?: NonNullable<ApiAssistantMessage["citations"]>;
  actions?: NonNullable<ApiAssistantMessage["actions"]>;
}) {
  const safeActions = actions.filter(
    (action) => action.type === "NAVIGATE" && action.href.startsWith("/espace/"),
  );
  if (citations.length === 0 && safeActions.length === 0) return null;

  return (
    <div className="assistant-evidence">
      {safeActions.length > 0 && (
        <div className="assistant-evidence__actions">
          {safeActions.map((action) => (
            <Link href={action.href} key={`${action.href}-${action.label}`}>
              {action.label} <ArrowRight size={14} />
            </Link>
          ))}
        </div>
      )}
      {citations.length > 0 && (
        <div className="assistant-evidence__sources">
          <small>Informations consultées</small>
          <span>
            {citations.map((citation) => (
              <i key={`${citation.type}-${citation.id}`}>{citation.label}</i>
            ))}
          </span>
        </div>
      )}
    </div>
  );
}

export function AssistantChat() {
  const { user } = useAuth();
  const isTenant = user?.role === "TENANT";
  const leasesResource = useApiResource<PaginatedResponse<ApiLease>>(
    "/leases?limit=100",
    isTenant,
  );
  const conversationsResource = useApiResource<
    PaginatedResponse<ApiAssistantConversation> | ApiAssistantConversation[]
  >("/chat/conversations");
  const activeLease = leasesResource.data?.data.find((lease) =>
    ["ACTIVE", "NOTICE"].includes(lease.status),
  );
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UiAssistantMessage[]>([
    {
      id: "welcome",
      role: "ASSISTANT",
      content: isTenant
        ? "Bonjour. Je peux vous guider pour votre logement, vos paiements, votre contrat ou une nouvelle demande. Que souhaitez-vous faire ?"
        : "Bonjour. Je peux vous aider à retrouver un dossier, comprendre une priorité ou préparer une action à valider. Par quoi commençons-nous ?",
      createdAt: now(),
    },
  ]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [claimIntake, setClaimIntake] = useState<"idle" | "describe" | "confirm">("idle");
  const [claimDraft, setClaimDraft] = useState<AssistantClaimDraft | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, claimDraft]);

  const conversations = useMemo(() => {
    const value = conversationsResource.data;
    if (!value) return [];
    return Array.isArray(value) ? value : value.data;
  }, [conversationsResource.data]);

  const addMessage = (
    role: UiAssistantMessage["role"],
    content: string,
    extra?: UiAssistantMessage["extra"],
  ) => {
    setMessages((current) => [
      ...current,
      { id: `${role}-${Date.now()}-${current.length}`, role, content, createdAt: now(), extra },
    ]);
  };

  const startClaim = () => {
    if (!activeLease) {
      addMessage(
        "ASSISTANT",
        "Je ne trouve pas de contrat en cours rattaché à votre compte. Votre gestionnaire doit d’abord compléter ce lien.",
      );
      return;
    }
    setClaimIntake("describe");
    setClaimDraft(null);
    addMessage(
      "ASSISTANT",
      "Décrivez ce que vous observez, depuis quand, et dites-moi s’il existe un danger immédiat. Vous relirez le résumé avant tout envoi.",
    );
  };

  const submitGeneralMessage = async (content: string) => {
    setPending(true);
    setMessages((current) => [
      ...current,
      {
        id: `pending-${Date.now()}`,
        role: "ASSISTANT",
        content: "",
        createdAt: now(),
        pending: true,
      },
    ]);
    try {
      let currentConversationId = conversationId;
      if (!currentConversationId) {
        const created = await apiRequest<ApiAssistantConversation>("/chat/conversations", {
          method: "POST",
          body: {
            title: content.slice(0, 80),
            ...(isTenant && activeLease ? { leaseId: activeLease.id } : {}),
          },
        });
        currentConversationId = created.id;
        setConversationId(created.id);
      }
      const reply = await apiRequest<AssistantReply>(
        `/chat/conversations/${currentConversationId}/messages`,
        {
          method: "POST",
          body: {
            content,
            clientRequestId: `web-${Date.now()}`,
          },
        },
      );
      const replyMessage =
        reply.assistantMessage ??
        reply.messages?.filter((message) => message.role === "ASSISTANT").at(-1);
      const replyContent =
        replyMessage?.content ??
        "J’ai bien reçu votre message. Ouvrez la fiche concernée pour poursuivre.";
      setMessages((current) => [
        ...current.filter((message) => !message.pending),
        {
          id: replyMessage?.id ?? `assistant-${Date.now()}`,
          role: "ASSISTANT",
          content: replyContent,
          createdAt: replyMessage?.createdAt ?? now(),
          extra: (
            <AssistantEvidence
              citations={reply.citations ?? replyMessage?.citations ?? []}
              actions={reply.actions ?? replyMessage?.actions ?? []}
            />
          ),
        },
      ]);
      conversationsResource.reload();
    } catch {
      setMessages((current) => [
        ...current.filter((message) => !message.pending),
        {
          id: `assistant-error-${Date.now()}`,
          role: "ASSISTANT",
          content:
            "Je n’arrive pas à consulter votre espace pour le moment. Vous pouvez utiliser les raccourcis ci-dessous ou réessayer dans un instant.",
          createdAt: now(),
        },
      ]);
    } finally {
      setPending(false);
    }
  };

  const send = async () => {
    const content = input.trim();
    if (!content || pending) return;
    setInput("");
    addMessage("USER", content);

    if (claimIntake === "describe" && activeLease) {
      const draft: AssistantClaimDraft = {
        leaseId: activeLease.id,
        propertyName: activeLease.property.name,
        title: createTitle(content),
        description: content,
      };
      setClaimDraft(draft);
      setClaimIntake("confirm");
      return;
    }

    await submitGeneralMessage(content);
  };

  const onClaimCreated = (claim: ApiClaim) => {
    setClaimIntake("idle");
    setClaimDraft(null);
    addMessage(
      "ASSISTANT",
      `Votre demande a bien été créée. Sa référence est ${claim.id.slice(0, 8).toUpperCase()}. Vous pouvez maintenant suivre chaque étape.`,
      <Link className="assistant-resource-link" href={`/espace/reclamations/${claim.id}`}>
        Ouvrir le dossier <ArrowRight size={15} />
      </Link>,
    );
  };

  const openConversation = async (conversation: ApiAssistantConversation) => {
    setConversationId(conversation.id);
    setPending(true);
    try {
      const history = await apiRequest<ApiAssistantMessage[]>(
        `/chat/conversations/${conversation.id}/messages`,
      );
      setMessages(
        history
          .filter((message) => message.role !== "SYSTEM")
          .map((message) => ({
            id: message.id,
            role: message.role === "USER" ? "USER" : "ASSISTANT",
            content: message.content,
            createdAt: message.createdAt,
            extra:
              message.role === "ASSISTANT" ? (
                <AssistantEvidence
                  citations={message.citations ?? []}
                  actions={message.actions ?? []}
                />
              ) : undefined,
          })),
      );
    } catch {
      setMessages([
        {
          id: `history-error-${Date.now()}`,
          role: "ASSISTANT",
          content:
            "Cette conversation ne peut pas être ouverte pour le moment. Réessayez dans un instant.",
          createdAt: now(),
        },
      ]);
    } finally {
      setPending(false);
    }
  };

  const suggestions = isTenant
    ? [
        { label: "Signaler un problème", icon: MessageSquarePlus, action: startClaim },
        {
          label: "Suivre mes demandes",
          icon: History,
          href: "/espace/reclamations",
        },
        { label: "Voir mon contrat", icon: FileSearch, href: "/espace/contrats" },
        { label: "Vérifier un paiement", icon: WalletCards, href: "/espace/paiements" },
      ]
    : [
        {
          label: "Quelles sont les priorités du jour ?",
          icon: Sparkles,
          prompt: "Quelles sont les priorités du jour dans mon portefeuille ?",
        },
        {
          label: "Retrouver une demande",
          icon: FileSearch,
          prompt: "Aide-moi à retrouver une réclamation.",
        },
        {
          label: "Voir les immeubles",
          icon: Building2,
          href: "/espace/immeubles",
        },
      ];

  return (
    <div className="workspace-view assistant-page">
      <PageHeader
        eyebrow="Assistant RentEase"
        title={isTenant ? "Expliquez, vérifiez, puis confirmez." : "Posez votre question simplement."}
        description={
          isTenant
            ? "L’assistant vous guide sans envoyer une demande à votre place."
            : "Retrouvez l’information utile et gardez la validation de chaque action."
        }
        actions={
          <Button
            variant="secondary"
            icon={<Plus size={16} />}
            onClick={() => {
              setConversationId(null);
              setClaimIntake("idle");
              setClaimDraft(null);
              setMessages([
                {
                  id: `welcome-${Date.now()}`,
                  role: "ASSISTANT",
                  content: "Une nouvelle conversation est ouverte. Comment puis-je vous aider ?",
                  createdAt: now(),
                },
              ]);
            }}
          >
            Nouvelle conversation
          </Button>
        }
      />

      <ContextualGuide title="Vous gardez le contrôle">
        L’assistant peut préparer une réponse ou une demande. Une carte récapitulative vous demande
        toujours de confirmer avant une création.
      </ContextualGuide>

      <div className="assistant-layout">
        <aside className="assistant-history">
          <div>
            <span className="assistant-history__icon">
              <Bot size={20} />
            </span>
            <div>
              <strong>Assistant RentEase</strong>
              <small>
                <i /> Disponible
              </small>
            </div>
          </div>
          <span className="assistant-history__label">Conversations récentes</span>
          {conversations.length > 0 ? (
            <nav>
              {conversations.slice(0, 8).map((conversation) => (
                <button
                  type="button"
                  key={conversation.id}
                  aria-pressed={conversationId === conversation.id}
                  onClick={() => void openConversation(conversation)}
                >
                  <span>
                    <strong>{conversation.title ?? "Conversation"}</strong>
                    <small>
                      {new Intl.DateTimeFormat("fr-FR", {
                        day: "2-digit",
                        month: "short",
                      }).format(new Date(conversation.updatedAt))}
                    </small>
                  </span>
                  {conversation.status === "HANDED_OFF" && (
                    <Badge tone="info">Transmise</Badge>
                  )}
                </button>
              ))}
            </nav>
          ) : (
            <p>Votre historique apparaîtra ici au fil de vos échanges.</p>
          )}
          <div className="assistant-history__privacy">
            <CheckCircle2 size={16} />
            <p>Les actions liées à un dossier apparaissent dans sa chronologie.</p>
          </div>
        </aside>

        <section className="assistant-chat">
          <div className="assistant-chat__top">
            <div>
              <Badge tone="success">En ligne</Badge>
              <strong>Conversation en cours</strong>
            </div>
            <span>
              <Sparkles size={15} /> Réponses adaptées à votre espace
            </span>
          </div>

          <div className="assistant-chat__messages" aria-live="polite">
            {messages.map((message) => (
              <AssistantMessage message={message} key={message.id} />
            ))}
            {claimIntake === "confirm" && claimDraft && (
              <AssistantMessage
                message={{
                  id: "claim-confirmation",
                  role: "ASSISTANT",
                  content: "Voici ce que j’ai compris. Relisez chaque information avant l’envoi.",
                  createdAt: now(),
                  extra: (
                    <ClaimConfirmationCard
                      draft={claimDraft}
                      onEdit={() => {
                        setClaimIntake("describe");
                        setInput(claimDraft.description);
                        setClaimDraft(null);
                      }}
                      onCreated={onClaimCreated}
                    />
                  ),
                }}
              />
            )}
            <div ref={endRef} />
          </div>

          <div className="assistant-suggestions" aria-label="Suggestions">
            {suggestions.map((suggestion) => {
              const SuggestionIcon = suggestion.icon;
              return "href" in suggestion && suggestion.href ? (
                <Link href={suggestion.href} key={suggestion.label}>
                  <SuggestionIcon size={15} /> {suggestion.label}
                </Link>
              ) : (
                <button
                  type="button"
                  key={suggestion.label}
                  onClick={() => {
                    if ("action" in suggestion && suggestion.action) {
                      suggestion.action();
                    } else if ("prompt" in suggestion && suggestion.prompt) {
                      setInput(suggestion.prompt);
                    }
                  }}
                >
                  <SuggestionIcon size={15} /> {suggestion.label}
                </button>
              );
            })}
          </div>

          <div className="assistant-composer">
            <label>
              <span className="sr-only">Votre message</span>
              <textarea
                rows={2}
                value={input}
                maxLength={5_000}
                placeholder={
                  claimIntake === "describe"
                    ? "Décrivez le problème, sa durée et le danger éventuel…"
                    : "Écrivez votre question…"
                }
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
              />
            </label>
            <Button
              aria-label="Envoyer le message"
              disabled={!input.trim() || pending}
              onClick={() => void send()}
              icon={<Send size={17} />}
            >
              Envoyer
            </Button>
          </div>
          <p className="assistant-composer__hint">
            Entrée pour envoyer · Maj + Entrée pour une nouvelle ligne
          </p>
        </section>
      </div>
    </div>
  );
}
