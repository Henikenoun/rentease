"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileText,
  LoaderCircle,
  MapPin,
  MessageSquareText,
  Paperclip,
  PlayCircle,
  Sparkles,
  UserRoundCheck,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ClaimAiReview } from "@/components/ai/claim-ai-review";
import { ClaimAssignmentCard } from "@/components/claims/claim-assignment-card";
import { ClaimConversation } from "@/components/claims/claim-conversation";
import { ClaimResolutionCard } from "@/components/claims/claim-resolution-card";
import { ClaimTimeline } from "@/components/claims/claim-timeline";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceState } from "@/components/workspace/resource-state";
import { StatusBadge } from "@/components/workspace/status-badge";
import { useApiResource } from "@/hooks/use-api-resource";
import { apiRequest } from "@/lib/api-client";
import {
  claimDueAt,
  claimPriorityLabels,
  claimStatusLabels,
  remainingSlaLabel,
} from "@/lib/claim-presenters";
import { formatDate } from "@/lib/formatters";
import { useAuth } from "@/providers/auth-provider";
import type {
  ApiClaim,
  ApiClaimEvent,
  ApiMedia,
  ApiPerson,
  PaginatedResponse,
} from "@/types/api";

type DetailTab = "overview" | "timeline" | "conversation" | "resolution";

function attachmentsFromClaim(claim: ApiClaim): ApiMedia[] {
  if (!Array.isArray(claim.attachments)) return [];
  return claim.attachments.filter(
    (item): item is ApiMedia =>
      typeof item === "object" &&
      item !== null &&
      "id" in item &&
      "originalName" in item &&
      "mimeType" in item,
  );
}

export function ClaimDetailView({ claimId }: { claimId: string }) {
  const { user } = useAuth();
  const isManager = user?.role !== "TENANT";
  const resource = useApiResource<ApiClaim>(`/claims/${claimId}`);
  const timelineResource = useApiResource<ApiClaimEvent[]>(`/claims/${claimId}/timeline`);
  const managersResource = useApiResource<PaginatedResponse<ApiPerson>>(
    "/users?limit=100",
    isManager,
  );
  const [tab, setTab] = useState<DetailTab>("overview");
  const [pendingStatus, setPendingStatus] = useState<ApiClaim["status"] | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const claim = resource.data;
  const attachments = useMemo(() => (claim ? attachmentsFromClaim(claim) : []), [claim]);
  const viewClaim = useMemo(() => {
    if (!claim) return null;
    const events = timelineResource.data ?? claim.events ?? [];
    const messages = events
      .filter(
        (event) =>
          event.type === "MESSAGE" &&
          Boolean(event.message) &&
          Boolean(event.actor),
      )
      .map((event) => ({
        id: event.id,
        body: event.message ?? "",
        visibility: event.visibility === "INTERNAL" ? "INTERNAL" as const : "SHARED" as const,
        author: {
          ...(event.actor as ApiPerson),
          email: event.actor?.email ?? "",
        },
        createdAt: event.createdAt,
      }));
    return {
      ...claim,
      events: events.map((event) => ({
        ...event,
        description: event.description ?? event.message,
      })),
      messages,
    };
  }, [claim, timelineResource.data]);

  const reloadDetail = () => {
    resource.reload();
    timelineResource.reload();
  };

  if (resource.status !== "success" || !claim || !viewClaim) {
    return (
      <div className="workspace-view">
        <Link className="back-link" href="/espace/reclamations">
          <ArrowLeft size={16} /> Retour aux demandes
        </Link>
        <ResourceState
          status={resource.status}
          error={resource.error}
          onRetry={resource.reload}
          label="cette demande"
        />
      </div>
    );
  }

  const assignee = claim.assignedTo ?? claim.assignee;
  const sla = remainingSlaLabel(claim);
  const pendingSuggestion =
    claim.aiStatus === "COMPLETED" &&
    !claim.aiReviewDecision &&
    Boolean(claim.aiSuggestedPriority);
  const managerList = managersResource.data?.data.filter(
    (person) => !person.role || person.role === "MANAGER",
  ) ?? [];

  const transition = async (status: ApiClaim["status"]) => {
    setPendingStatus(status);
    setActionError(null);
    try {
      await apiRequest(`/claims/${claim.id}/status`, {
        method: "PATCH",
        body: { status, revision: claim.revision ?? 0 },
      });
      reloadDetail();
    } catch (caught) {
      setActionError(
        caught instanceof Error ? caught.message : "Le statut n’a pas pu être mis à jour.",
      );
    } finally {
      setPendingStatus(null);
    }
  };

  return (
    <div className="workspace-view">
      <Link className="back-link" href="/espace/reclamations">
        <ArrowLeft size={16} /> Retour aux demandes
      </Link>
      <PageHeader
        eyebrow={`Dossier ${claim.id.slice(0, 8).toUpperCase()}`}
        title={claim.title}
        description={`${claim.lease.property.name} · créée le ${formatDate(claim.createdAt)}`}
        actions={
          isManager && ["OPEN", "WAITING_TENANT"].includes(claim.status) ? (
            <Button
              disabled={pendingStatus !== null}
              onClick={() => void transition("IN_PROGRESS")}
              icon={
                pendingStatus === "IN_PROGRESS" ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <PlayCircle size={16} />
                )
              }
            >
              Prendre en charge
            </Button>
          ) : undefined
        }
      />

      <div className="claim-detail-summary">
        <Panel className="claim-detail-summary__main" elevated>
          <div className="claim-detail-summary__badges">
            <StatusBadge status={claimStatusLabels[claim.status].toLocaleLowerCase("fr")} />
            <StatusBadge status={claimPriorityLabels[claim.priority].toLocaleLowerCase("fr")} />
            {claim.source === "ASSISTANT" && (
              <Badge tone="ai">
                <Sparkles size={13} /> Préparée avec l’assistant
              </Badge>
            )}
          </div>
          <p className="claim-detail-summary__description">{claim.description}</p>
          <div className="claim-detail-summary__facts">
            <span>
              <MapPin size={17} />
              <small>Logement</small>
              <Link href={`/espace/biens/${claim.lease.property.id}`}>
                {claim.lease.property.name}
              </Link>
            </span>
            <span>
              <UserRoundCheck size={17} />
              <small>Locataire</small>
              <strong>
                {claim.tenant.firstName} {claim.tenant.lastName}
              </strong>
            </span>
            <span>
              <Wrench size={17} />
              <small>Catégorie</small>
              <strong>{claim.aiCategory ?? claim.category ?? "À préciser"}</strong>
            </span>
          </div>
        </Panel>

        <Panel className={`sla-card sla-card--${sla.state}`} elevated>
          <span className="sla-card__icon">
            {sla.state === "late" ? <AlertTriangle size={22} /> : <Clock3 size={22} />}
          </span>
          <small>Délai de prise en charge</small>
          <strong>{sla.label}</strong>
          <p>
            Repère prévu : {formatDate(claimDueAt(claim).toISOString())} à{" "}
            {new Intl.DateTimeFormat("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
            }).format(claimDueAt(claim))}
          </p>
          {assignee ? (
            <span className="sla-card__owner">
              <UserRoundCheck size={15} /> {assignee.firstName} {assignee.lastName}
            </span>
          ) : (
            <span className="sla-card__owner sla-card__owner--empty">
              Aucun responsable désigné
            </span>
          )}
        </Panel>
      </div>

      {pendingSuggestion && isManager && (
        <ClaimAiReview claim={claim} onReviewed={reloadDetail} />
      )}

      <ContextualGuide title="Tout le suivi reste dans ce dossier">
        Les décisions, messages, rendez-vous et confirmations de résolution apparaissent dans la
        même chronologie.
      </ContextualGuide>

      <nav className="detail-tabs" aria-label="Sections de la demande">
        {[
          { id: "overview" as const, label: "Pilotage" },
          { id: "timeline" as const, label: "Chronologie" },
          {
            id: "conversation" as const,
            label: `Conversation${viewClaim.messages?.length ? ` (${viewClaim.messages.length})` : ""}`,
          },
          { id: "resolution" as const, label: "Résolution" },
        ].map((item) => (
          <button
            type="button"
            key={item.id}
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="claim-pilot-grid">
          {isManager && (
            <Panel>
              <div className="panel-heading">
                <div>
                  <span>Organisation</span>
                  <h2>Responsable & rendez-vous</h2>
                </div>
                <CalendarClock size={20} className="panel-heading__icon" />
              </div>
              <ClaimAssignmentCard
                claim={claim}
                managers={managerList}
                onUpdated={reloadDetail}
              />
              {managersResource.status === "error" && (
                <p className="form-hint">
                  Les membres de l’équipe ne sont pas disponibles pour le moment.
                </p>
              )}
            </Panel>
          )}

          <Panel>
            <div className="panel-heading">
              <div>
                <span>Pièces jointes</span>
                <h2>Éléments du dossier</h2>
              </div>
              <Paperclip size={20} className="panel-heading__icon" />
            </div>
            {attachments.length > 0 ? (
              <div className="claim-attachments">
                {attachments.map((attachment) => (
                  <a
                    href={attachment.url ?? "#"}
                    key={attachment.id}
                    aria-disabled={!attachment.url}
                  >
                    <span>
                      <FileText size={18} />
                    </span>
                    <div>
                      <strong>{attachment.originalName}</strong>
                      <small>{attachment.mimeType}</small>
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              <div className="calm-empty">
                <Paperclip size={21} />
                <div>
                  <strong>Aucune pièce jointe</strong>
                  <p>Les justificatifs et preuves d’intervention apparaîtront ici.</p>
                </div>
              </div>
            )}
          </Panel>

          {isManager && (
            <Panel>
              <div className="panel-heading">
                <div>
                  <span>Avancement</span>
                  <h2>Mettre le suivi à jour</h2>
                </div>
              </div>
              <div className="claim-status-actions">
                {claim.status === "IN_PROGRESS" && (
                  <Button
                    variant="secondary"
                    disabled={pendingStatus !== null}
                    onClick={() => void transition("WAITING_TENANT")}
                    icon={<MessageSquareText size={16} />}
                  >
                    Attendre une réponse
                  </Button>
                )}
                {claim.status === "WAITING_TENANT" && (
                  <Button
                    variant="secondary"
                    disabled={pendingStatus !== null}
                    onClick={() => void transition("IN_PROGRESS")}
                    icon={<Wrench size={16} />}
                  >
                    Reprendre le traitement
                  </Button>
                )}
                <Button
                  variant="quiet"
                  onClick={() => setTab("resolution")}
                  icon={<CheckCircle2 size={16} />}
                >
                  Préparer la résolution
                </Button>
              </div>
              {actionError && (
                <p className="form-alert" role="alert">
                  {actionError}
                </p>
              )}
            </Panel>
          )}
        </div>
      )}

      {tab === "timeline" && (
        <Panel>
          <div className="panel-heading">
            <div>
              <span>Historique partagé</span>
              <h2>Chronologie complète</h2>
            </div>
            <CalendarClock size={20} className="panel-heading__icon" />
          </div>
          <ClaimTimeline claim={viewClaim} />
        </Panel>
      )}

      {tab === "conversation" && (
        <Panel>
          <div className="panel-heading">
            <div>
              <span>Échanges</span>
              <h2>Conversation du dossier</h2>
            </div>
            <MessageSquareText size={20} className="panel-heading__icon" />
          </div>
          <ClaimConversation
            claim={viewClaim}
            isManager={isManager}
            onUpdated={reloadDetail}
          />
        </Panel>
      )}

      {tab === "resolution" && (
        <Panel>
          <div className="panel-heading">
            <div>
              <span>Clôture partagée</span>
              <h2>Résolution et confirmation</h2>
            </div>
            <CheckCircle2 size={20} className="panel-heading__icon" />
          </div>
          <ClaimResolutionCard
            claim={claim}
            isManager={isManager}
            onUpdated={reloadDetail}
          />
        </Panel>
      )}
    </div>
  );
}
