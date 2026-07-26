"use client";

import { LoaderCircle, LockKeyhole, Send, UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { formatDate } from "@/lib/formatters";
import type { ApiClaim, ApiClaimMessage } from "@/types/api";

export function ClaimConversation({
  claim,
  isManager,
  onUpdated,
}: {
  claim: ApiClaim;
  isManager: boolean;
  onUpdated: () => void;
}) {
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState<"SHARED" | "INTERNAL">("SHARED");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messages = claim.messages ?? [];

  const submit = async () => {
    const trimmed = body.trim();
    if (trimmed.length < 2) return;
    setPending(true);
    setError(null);
    try {
      await apiRequest<ApiClaimMessage>(`/claims/${claim.id}/messages`, {
        method: "POST",
        body: {
          message: trimmed,
          visibility: visibility === "SHARED" ? "TENANT" : "INTERNAL",
        },
      });
      setBody("");
      onUpdated();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Votre message n’a pas pu être envoyé.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="claim-conversation">
      <div className="claim-message-list" aria-live="polite">
        {messages.length === 0 ? (
          <div className="conversation-empty">
            <UserRound size={20} />
            <div>
              <strong>La conversation peut commencer ici.</strong>
              <p>Les messages partagés resteront attachés à cette demande.</p>
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <article
              className={
                message.author.id === claim.tenantId
                  ? "claim-message claim-message--tenant"
                  : "claim-message claim-message--manager"
              }
              key={message.id}
            >
              <div>
                <strong>
                  {message.author.firstName} {message.author.lastName}
                </strong>
                {message.visibility === "INTERNAL" && (
                  <span>
                    <LockKeyhole size={12} /> Note interne
                  </span>
                )}
              </div>
              <p>{message.body}</p>
              <time dateTime={message.createdAt}>
                {formatDate(message.createdAt)} ·{" "}
                {new Intl.DateTimeFormat("fr-FR", {
                  hour: "2-digit",
                  minute: "2-digit",
                }).format(new Date(message.createdAt))}
              </time>
            </article>
          ))
        )}
      </div>

      <div className="claim-reply">
        {isManager && (
          <div className="reply-visibility" role="group" aria-label="Visibilité du message">
            <button
              type="button"
              aria-pressed={visibility === "SHARED"}
              onClick={() => setVisibility("SHARED")}
            >
              Partagé avec le locataire
            </button>
            <button
              type="button"
              aria-pressed={visibility === "INTERNAL"}
              onClick={() => setVisibility("INTERNAL")}
            >
              Note interne
            </button>
          </div>
        )}
        <label>
          <span className="sr-only">Votre message</span>
          <textarea
            value={body}
            rows={3}
            maxLength={5_000}
            placeholder={
              visibility === "INTERNAL"
                ? "Ajouter une note pour l’équipe…"
                : "Écrire un message clair…"
            }
            onChange={(event) => setBody(event.target.value)}
          />
        </label>
        {error && (
          <p className="form-alert" role="alert">
            {error}
          </p>
        )}
        <div className="claim-reply__footer">
          <small>{body.length}/5 000</small>
          <Button
            disabled={pending || body.trim().length < 2}
            onClick={() => void submit()}
            icon={
              pending ? <LoaderCircle className="spin" size={16} /> : <Send size={16} />
            }
          >
            {pending ? "Envoi…" : visibility === "INTERNAL" ? "Ajouter la note" : "Envoyer"}
          </Button>
        </div>
      </div>
    </div>
  );
}
