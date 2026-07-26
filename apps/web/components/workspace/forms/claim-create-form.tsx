"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, X } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ApiError, apiRequest } from "@/lib/api-client";

const claimSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5_000),
});

type ClaimValues = z.infer<typeof claimSchema>;

export function ClaimCreateForm({
  leaseId,
  propertyName,
  onCancel,
  onCreated,
}: {
  leaseId: string;
  propertyName: string;
  onCancel: () => void;
  onCreated: () => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ClaimValues>({ resolver: zodResolver(claimSchema) });

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await apiRequest("/claims", {
        method: "POST",
        body: { leaseId, ...values },
      });
      onCreated();
    } catch (error) {
      setServerError(
        error instanceof ApiError ? error.message : "La demande n’a pas pu être créée.",
      );
    }
  });

  return (
    <Panel className="collection-panel" elevated>
      <div className="panel-heading">
        <div>
          <span>Nouvelle demande · {propertyName}</span>
          <h2>Décrivez le problème observé</h2>
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={<X size={15} />}
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Fermer
        </Button>
      </div>
      <form className="resource-form" onSubmit={submit} noValidate>
        {serverError && (
          <p className="form-alert" role="alert">
            {serverError}
          </p>
        )}
        <label className="field">
          <span>Titre</span>
          <input
            {...register("title")}
            aria-invalid={Boolean(errors.title)}
            placeholder="Ex. Fuite sous l’évier"
          />
          {errors.title && <small className="field__error">3 à 160 caractères.</small>}
        </label>
        <label className="field">
          <span>Description</span>
          <textarea
            {...register("description")}
            rows={6}
            aria-invalid={Boolean(errors.description)}
            placeholder="Précisez ce que vous observez, depuis quand et si la situation présente un danger."
          />
          {errors.description && (
            <small className="field__error">10 à 5 000 caractères.</small>
          )}
        </label>
        <p className="ai-disclaimer">
          Si l’assistance IA est activée, son triage restera une suggestion soumise à validation.
        </p>
        <div className="resource-form__actions">
          <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Annuler
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <LoaderCircle className="spin" size={16} />}
            {isSubmitting ? "Envoi…" : "Envoyer la demande"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
