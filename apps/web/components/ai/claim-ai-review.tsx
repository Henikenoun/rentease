"use client";

import { Bot, Check, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import { apiRequest } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import type { ApiClaim } from "@/types/api";

const priorityLabels: Record<ApiClaim["priority"], string> = {
  LOW: "basse",
  MEDIUM: "moyenne",
  HIGH: "haute",
  EMERGENCY: "urgente",
};

const priorities = Object.keys(priorityLabels) as ApiClaim["priority"][];

export function ClaimAiReview({
  claim,
  onReviewed,
}: {
  claim: ApiClaim;
  onReviewed: () => void;
}) {
  const [pending, setPending] = useState<"ACCEPT" | "REJECT" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedPriority, setSelectedPriority] = useState<ApiClaim["priority"]>(
    claim.aiSuggestedPriority ?? claim.priority,
  );

  async function decide(decision: "ACCEPT" | "REJECT") {
    setPending(decision);
    setError(null);
    try {
      await apiRequest(`/ai/claims/${claim.id}/review`, {
        method: "POST",
        body:
          decision === "ACCEPT"
            ? { decision, priority: selectedPriority }
            : { decision },
      });
      onReviewed();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "La décision n’a pas pu être enregistrée.",
      );
    } finally {
      setPending(null);
    }
  }

  return (
    <Panel className="ai-review-panel" elevated>
      <span className="ai-orb" aria-hidden="true">
        <Bot size={21} />
      </span>
      <div className="ai-review-panel__content">
        <Badge tone="ai">
          Suggestion de l’assistant · à vérifier
        </Badge>
        <h2>{claim.title}</h2>
        <p>
          {claim.aiSummary ??
            "L’assistant a préparé une proposition à relire avant de poursuivre."}
        </p>
        <div className="ai-review-panel__facts">
          <span>
            Priorité proposée :{" "}
            <strong>
              {claim.aiSuggestedPriority
                ? priorityLabels[claim.aiSuggestedPriority]
                : "non déterminée"}
            </strong>
          </span>
          <label className="field" htmlFor={`ai-priority-${claim.id}`}>
            <span>Priorité retenue par le gestionnaire</span>
            <select
              id={`ai-priority-${claim.id}`}
              value={selectedPriority}
              disabled={pending !== null}
              onChange={(event) => {
                setSelectedPriority(event.target.value as ApiClaim["priority"]);
                setError(null);
              }}
            >
              {priorities.map((priority) => (
                <option key={priority} value={priority}>
                  {priorityLabels[priority]}
                </option>
              ))}
            </select>
          </label>
          {claim.aiRequiresEmergencyAction && (
            <span className="ai-review-panel__warning">
              <ShieldAlert size={15} /> Danger potentiel à vérifier immédiatement
            </span>
          )}
        </div>
        {claim.aiSuggestedReply && (
          <blockquote>
            <small>Réponse proposée — à relire avant tout envoi</small>
            {claim.aiSuggestedReply}
          </blockquote>
        )}
        {error && (
          <p className="form-alert" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="ai-review-panel__actions">
        <Button
          variant="secondary"
          disabled={pending !== null}
          onClick={() => void decide("REJECT")}
          icon={<X size={15} />}
        >
          Rejeter
        </Button>
        <Button
          disabled={pending !== null}
          onClick={() => void decide("ACCEPT")}
          icon={<Check size={15} />}
        >
          Valider la priorité
        </Button>
      </div>
    </Panel>
  );
}
