import {
  CalendarCheck,
  CheckCircle2,
  Circle,
  MessageSquareText,
  UserCheck,
  Wrench,
} from "lucide-react";
import { formatDate } from "@/lib/formatters";
import { claimStatusLabels } from "@/lib/claim-presenters";
import type { ApiClaim, ApiClaimEvent } from "@/types/api";

function eventIcon(type: string) {
  const normalized = type.toUpperCase();
  if (normalized.includes("MESSAGE")) return MessageSquareText;
  if (normalized.includes("ASSIGN")) return UserCheck;
  if (normalized.includes("APPOINT")) return CalendarCheck;
  if (normalized.includes("RESOLV") || normalized.includes("CLOSE")) return CheckCircle2;
  if (normalized.includes("WORK") || normalized.includes("PROGRESS")) return Wrench;
  return Circle;
}

const eventLabels: Record<string, string> = {
  CREATED: "Demande créée",
  MESSAGE: "Nouveau message",
  STATUS_CHANGED: "Statut mis à jour",
  PRIORITY_CHANGED: "Priorité ajustée",
  ASSIGNED: "Responsable désigné",
  ATTACHMENT_ADDED: "Pièce jointe ajoutée",
  AI_REVIEWED: "Suggestion vérifiée",
  RESOLUTION_PROPOSED: "Résolution proposée",
  RESOLUTION_CONFIRMED: "Résolution confirmée",
  REOPENED: "Demande reprise",
  RATED: "Suivi évalué",
  APPOINTMENT_SCHEDULED: "Rendez-vous planifié",
};

function fallbackEvents(claim: ApiClaim): ApiClaimEvent[] {
  const events: ApiClaimEvent[] = [
    {
      id: `${claim.id}-created`,
      type: "CREATED",
      label: "Demande créée",
      description: claim.description,
      actor: claim.tenant,
      createdAt: claim.createdAt,
    },
  ];
  if (claim.status !== "OPEN") {
    events.push({
      id: `${claim.id}-updated`,
      type: "STATUS_CHANGED",
      label: claimStatusLabels[claim.status],
      description:
        claim.status === "RESOLVED" || claim.status === "CLOSED"
          ? claim.resolutionSummary ?? "La demande a été indiquée comme résolue."
          : "Le traitement de la demande a avancé.",
      actor: claim.assignedTo ?? claim.assignee,
      createdAt: claim.resolvedAt ?? claim.updatedAt,
    });
  }
  return events;
}

export function ClaimTimeline({ claim }: { claim: ApiClaim }) {
  const events = (claim.events?.length ? claim.events : fallbackEvents(claim)).sort(
    (left, right) =>
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
  );

  return (
    <div className="claim-timeline">
      {events.map((event, index) => {
        const Icon = eventIcon(event.type);
        return (
          <article key={event.id}>
            <span className="claim-timeline__rail" aria-hidden="true">
              <i>
                <Icon size={15} />
              </i>
              {index < events.length - 1 && <b />}
            </span>
            <div>
              <span className="claim-timeline__meta">
                <time dateTime={event.createdAt}>
                  {formatDate(event.createdAt)} ·{" "}
                  {new Intl.DateTimeFormat("fr-FR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  }).format(new Date(event.createdAt))}
                </time>
                {event.actor && (
                  <small>
                    {event.actor.firstName} {event.actor.lastName}
                  </small>
                )}
              </span>
              <strong>
                {event.label ??
                  (event.toStatus
                    ? claimStatusLabels[event.toStatus]
                    : eventLabels[event.type] ?? "Mise à jour du dossier")}
              </strong>
              {event.description && <p>{event.description}</p>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
