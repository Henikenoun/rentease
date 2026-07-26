"use client";

import { AlertTriangle, Check, LoaderCircle, MapPin, Pencil, Send } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import type { ApiClaim } from "@/types/api";

export interface AssistantClaimDraft {
  title: string;
  description: string;
  leaseId: string;
  propertyName: string;
}

export function ClaimConfirmationCard({
  draft,
  onEdit,
  onCreated,
}: {
  draft: AssistantClaimDraft;
  onEdit: () => void;
  onCreated: (claim: ApiClaim) => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    if (!confirmed) return;
    setPending(true);
    setError(null);
    try {
      const claim = await apiRequest<ApiClaim>("/claims", {
        method: "POST",
        body: {
          leaseId: draft.leaseId,
          title: draft.title,
          description: draft.description,
        },
      });
      onCreated(claim);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "La demande n’a pas pu être envoyée.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="assistant-confirmation" aria-label="Demande à confirmer">
      <div className="assistant-confirmation__heading">
        <Badge tone="warning">
          <AlertTriangle size={13} /> À relire avant l’envoi
        </Badge>
        <strong>{draft.title}</strong>
        <span>
          <MapPin size={14} /> {draft.propertyName}
        </span>
      </div>
      <p>{draft.description}</p>
      <label className="assistant-consent">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        <span>
          <Check size={14} />
        </span>
        Je confirme que ce résumé décrit bien le problème observé.
      </label>
      {error && (
        <p className="form-alert" role="alert">
          {error}
        </p>
      )}
      <div className="assistant-confirmation__actions">
        <Button
          variant="secondary"
          size="sm"
          disabled={pending}
          onClick={onEdit}
          icon={<Pencil size={14} />}
        >
          Modifier
        </Button>
        <Button
          size="sm"
          disabled={!confirmed || pending}
          onClick={() => void create()}
          icon={
            pending ? <LoaderCircle className="spin" size={15} /> : <Send size={15} />
          }
        >
          {pending ? "Envoi…" : "Envoyer la demande"}
        </Button>
      </div>
    </section>
  );
}
