"use client";

import { CheckCircle2, LoaderCircle, RotateCcw, Star } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import type { ApiClaim } from "@/types/api";

export function ClaimResolutionCard({
  claim,
  isManager,
  onUpdated,
}: {
  claim: ApiClaim;
  isManager: boolean;
  onUpdated: () => void;
}) {
  const [summary, setSummary] = useState(claim.resolutionSummary ?? "");
  const [rating, setRating] = useState(claim.satisfactionRating ?? 0);
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const resolved = ["RESOLVED", "CLOSED"].includes(claim.status);

  const run = async (action: "resolve" | "confirm" | "reopen" | "rate") => {
    setPending(action);
    setNotice(null);
    try {
      if (action === "resolve") {
        await apiRequest(`/claims/${claim.id}/resolve`, {
          method: "POST",
          body: { summary: summary.trim() },
        });
      } else if (action === "confirm") {
        await apiRequest(`/claims/${claim.id}/confirm-resolution`, { method: "POST" });
      } else if (action === "reopen") {
        await apiRequest(`/claims/${claim.id}/reopen`, {
          method: "POST",
          body: { reason: "Le problème persiste." },
        });
      } else {
        await apiRequest(`/claims/${claim.id}/rating`, {
          method: "POST",
          body: { rating },
        });
      }
      setNotice(
        action === "resolve"
          ? "La résolution est prête à être confirmée."
          : action === "confirm"
            ? "Merci, la résolution est confirmée."
            : action === "reopen"
              ? "La demande est de nouveau en cours."
              : "Votre avis a été enregistré.",
      );
      onUpdated();
    } catch (caught) {
      setNotice(
        caught instanceof Error ? caught.message : "Cette action n’a pas pu être enregistrée.",
      );
    } finally {
      setPending(null);
    }
  };

  if (isManager && !resolved) {
    return (
      <div className="resolution-form">
        <label className="field">
          <span>Ce qui a été vérifié et corrigé</span>
          <textarea
            rows={5}
            value={summary}
            maxLength={5_000}
            placeholder="Décrivez l’intervention, le résultat et les éléments transmis au locataire…"
            onChange={(event) => setSummary(event.target.value)}
          />
        </label>
        <p>
          Le locataire pourra confirmer que le problème est bien réglé ou demander une reprise.
        </p>
        {notice && (
          <p className="inline-notice" role="status">
            {notice}
          </p>
        )}
        <Button
          disabled={summary.trim().length < 10 || pending !== null}
          onClick={() => void run("resolve")}
          icon={
            pending === "resolve" ? (
              <LoaderCircle className="spin" size={16} />
            ) : (
              <CheckCircle2 size={16} />
            )
          }
        >
          Proposer la résolution
        </Button>
      </div>
    );
  }

  if (!resolved) {
    return (
      <div className="resolution-waiting">
        <span>
          <LoaderCircle size={20} />
        </span>
        <div>
          <strong>Le suivi est toujours en cours.</strong>
          <p>Vous serez invité à confirmer lorsque le gestionnaire aura terminé l’intervention.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="resolution-summary">
      <span className="resolution-summary__icon">
        <CheckCircle2 size={23} />
      </span>
      <div>
        <strong>Résolution proposée</strong>
        <p>{claim.resolutionSummary ?? "Le gestionnaire a indiqué que le problème est résolu."}</p>
      </div>
      {!isManager && claim.status === "RESOLVED" && (
        <div className="resolution-summary__actions">
          <Button
            disabled={pending !== null}
            onClick={() => void run("confirm")}
            icon={<CheckCircle2 size={16} />}
          >
            Confirmer que tout est réglé
          </Button>
          <Button
            variant="secondary"
            disabled={pending !== null}
            onClick={() => void run("reopen")}
            icon={<RotateCcw size={16} />}
          >
            Le problème persiste
          </Button>
        </div>
      )}
      {!isManager && claim.status === "CLOSED" && !claim.satisfactionRating && (
        <div className="rating-form">
          <span>Comment évaluez-vous le suivi ?</span>
          <div role="group" aria-label="Note de satisfaction">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                type="button"
                key={value}
                aria-label={`${value} étoile${value > 1 ? "s" : ""}`}
                aria-pressed={rating === value}
                onClick={() => setRating(value)}
              >
                <Star size={20} />
              </button>
            ))}
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={rating === 0 || pending !== null}
            onClick={() => void run("rate")}
          >
            Envoyer mon avis
          </Button>
        </div>
      )}
      {notice && (
        <p className="inline-notice" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
