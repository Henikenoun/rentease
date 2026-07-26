"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, X } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ApiError, apiRequest } from "@/lib/api-client";

const propertySchema = z.object({
  reference: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(160),
  addressLine1: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(100),
  monthlyRent: z.number().min(0),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
});

type PropertyValues = z.infer<typeof propertySchema>;

export function PropertyCreateForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: () => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PropertyValues>({
    resolver: zodResolver(propertySchema),
    defaultValues: { currency: "TND" },
  });

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await apiRequest("/properties", { method: "POST", body: values });
      onCreated();
    } catch (error) {
      setServerError(
        error instanceof ApiError ? error.message : "Le bien n’a pas pu être créé.",
      );
    }
  });

  return (
    <Panel className="collection-panel" elevated>
      <div className="panel-heading">
        <div>
          <span>Nouveau bien</span>
          <h2>Informations essentielles</h2>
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
        <div className="resource-form__grid">
          <label className="field">
            <span>Référence</span>
            <input
              {...register("reference")}
              aria-invalid={Boolean(errors.reference)}
              placeholder="APT-TUN-001"
            />
            {errors.reference && <small className="field__error">2 à 40 caractères.</small>}
          </label>
          <label className="field">
            <span>Nom</span>
            <input
              {...register("name")}
              aria-invalid={Boolean(errors.name)}
              placeholder="Appartement Centre"
            />
            {errors.name && <small className="field__error">2 à 160 caractères.</small>}
          </label>
          <label className="field resource-form__wide">
            <span>Adresse</span>
            <input
              {...register("addressLine1")}
              aria-invalid={Boolean(errors.addressLine1)}
              placeholder="10 avenue de la République"
            />
            {errors.addressLine1 && <small className="field__error">Adresse requise.</small>}
          </label>
          <label className="field">
            <span>Ville</span>
            <input
              {...register("city")}
              aria-invalid={Boolean(errors.city)}
              placeholder="Tunis"
            />
            {errors.city && <small className="field__error">Ville requise.</small>}
          </label>
          <label className="field">
            <span>Loyer mensuel</span>
            <input
              {...register("monthlyRent", { valueAsNumber: true })}
              type="number"
              min="0"
              step="0.01"
              aria-invalid={Boolean(errors.monthlyRent)}
            />
            {errors.monthlyRent && <small className="field__error">Montant positif requis.</small>}
          </label>
          <label className="field">
            <span>Devise ISO</span>
            <input
              {...register("currency")}
              maxLength={3}
              aria-invalid={Boolean(errors.currency)}
            />
            {errors.currency && <small className="field__error">Code ISO sur 3 lettres.</small>}
          </label>
        </div>
        <div className="resource-form__actions">
          <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Annuler
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <LoaderCircle className="spin" size={16} />}
            {isSubmitting ? "Création…" : "Créer le bien"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
