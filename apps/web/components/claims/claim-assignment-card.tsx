"use client";

import { CalendarPlus, Check, LoaderCircle, UserRoundCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import type { ApiClaim, ApiPerson } from "@/types/api";

export function ClaimAssignmentCard({
  claim,
  managers,
  onUpdated,
}: {
  claim: ApiClaim;
  managers: ApiPerson[];
  onUpdated: () => void;
}) {
  const [assigneeId, setAssigneeId] = useState(
    claim.assignedToId ?? claim.assigneeId ?? "",
  );
  const [scheduledAt, setScheduledAt] = useState(
    claim.scheduledAt ? claim.scheduledAt.slice(0, 16) : "",
  );
  const [pending, setPending] = useState<"assign" | "schedule" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const assign = async () => {
    if (!assigneeId) return;
    setPending("assign");
    setNotice(null);
    try {
      await apiRequest(`/claims/${claim.id}/assignment`, {
        method: "PATCH",
        body: { assigneeId, revision: claim.revision ?? 0 },
      });
      setNotice("Responsable enregistré.");
      onUpdated();
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "L’affectation a échoué.");
    } finally {
      setPending(null);
    }
  };

  const schedule = async () => {
    if (!scheduledAt) return;
    setPending("schedule");
    setNotice(null);
    try {
      await apiRequest(`/claims/${claim.id}/appointments`, {
        method: "POST",
        body: { scheduledAt: new Date(scheduledAt).toISOString() },
      });
      setNotice("Rendez-vous ajouté à la chronologie.");
      onUpdated();
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Le rendez-vous n’a pas pu être ajouté.");
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="claim-management-form">
      <label className="field">
        <span>Responsable du suivi</span>
        <select value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
          <option value="">Choisir un membre de l’équipe</option>
          {managers.map((manager) => (
            <option value={manager.id} key={manager.id}>
              {manager.firstName} {manager.lastName}
            </option>
          ))}
        </select>
      </label>
      <Button
        variant="secondary"
        disabled={!assigneeId || pending !== null}
        onClick={() => void assign()}
        icon={
          pending === "assign" ? (
            <LoaderCircle className="spin" size={16} />
          ) : (
            <UserRoundCheck size={16} />
          )
        }
      >
        Affecter
      </Button>
      <span className="claim-management-form__divider" />
      <label className="field">
        <span>Prochain rendez-vous</span>
        <input
          type="datetime-local"
          value={scheduledAt}
          onChange={(event) => setScheduledAt(event.target.value)}
        />
      </label>
      <Button
        variant="secondary"
        disabled={!scheduledAt || pending !== null}
        onClick={() => void schedule()}
        icon={
          pending === "schedule" ? (
            <LoaderCircle className="spin" size={16} />
          ) : (
            <CalendarPlus size={16} />
          )
        }
      >
        Planifier
      </Button>
      {notice && (
        <p className="inline-notice" role="status">
          <Check size={14} /> {notice}
        </p>
      )}
    </div>
  );
}
