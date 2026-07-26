"use client";

import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CircleDollarSign,
  FileCheck2,
  LoaderCircle,
} from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceState } from "@/components/workspace/resource-state";
import { useApiResource } from "@/hooks/use-api-resource";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency, formatDate } from "@/lib/formatters";
import type {
  ApiLease,
  ApiPerson,
  ApiProperty,
  PaginatedResponse,
} from "@/types/api";

interface LeaseDraft {
  propertyId: string;
  tenantId: string;
  startsAt: string;
  endsAt: string;
  monthlyRent: string;
  depositAmount: string;
  currency: string;
}

const emptyDraft: LeaseDraft = {
  propertyId: "",
  tenantId: "",
  startsAt: "",
  endsAt: "",
  monthlyRent: "",
  depositAmount: "",
  currency: "TND",
};

export function LeaseWizard() {
  const router = useRouter();
  const propertiesResource =
    useApiResource<PaginatedResponse<ApiProperty>>("/properties?limit=100");
  const usersResource = useApiResource<PaginatedResponse<ApiPerson>>("/users?limit=100");
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<LeaseDraft>(emptyDraft);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const properties = propertiesResource.data?.data.filter(
    (property) => property.status !== "ARCHIVED",
  ) ?? [];
  const tenants =
    usersResource.data?.data.filter(
      (person) => !person.role || person.role === "TENANT",
    ) ?? [];
  const selectedProperty = properties.find(
    (property) => property.id === draft.propertyId,
  );
  const selectedTenant = tenants.find((tenant) => tenant.id === draft.tenantId);
  const canContinue =
    step === 0
      ? Boolean(draft.propertyId && draft.tenantId)
      : step === 1
        ? Boolean(
            draft.startsAt &&
              Number(draft.monthlyRent) >= 0 &&
              Number(draft.depositAmount) >= 0 &&
              (!draft.endsAt || draft.endsAt >= draft.startsAt),
          )
        : true;

  const update = (field: keyof LeaseDraft, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setError(null);
  };

  const selectProperty = (propertyId: string) => {
    const property = properties.find((item) => item.id === propertyId);
    setDraft((current) => ({
      ...current,
      propertyId,
      monthlyRent: property?.monthlyRent ?? current.monthlyRent,
      depositAmount: property?.monthlyRent ?? current.depositAmount,
      currency: property?.currency ?? current.currency,
    }));
  };

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      const lease = await apiRequest<ApiLease>("/leases", {
        method: "POST",
        body: {
          propertyId: draft.propertyId,
          tenantId: draft.tenantId,
          startsAt: draft.startsAt,
          ...(draft.endsAt ? { endsAt: draft.endsAt } : {}),
          monthlyRent: Number(draft.monthlyRent),
          depositAmount: Number(draft.depositAmount),
          currency: draft.currency,
        },
      });
      router.push(`/espace/contrats/${lease.id}`);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Le contrat n’a pas pu être créé.",
      );
    } finally {
      setPending(false);
    }
  };

  if (
    propertiesResource.status !== "success" ||
    usersResource.status !== "success"
  ) {
    const error = propertiesResource.error ?? usersResource.error;
    return (
      <div className="workspace-view">
        <PageHeader eyebrow="Nouveau contrat" title="Préparation du dossier" />
        <ResourceState
          status={
            propertiesResource.status === "error" || usersResource.status === "error"
              ? "error"
              : "loading"
          }
          error={error}
          onRetry={() => {
            propertiesResource.reload();
            usersResource.reload();
          }}
          label="les éléments du contrat"
        />
      </div>
    );
  }

  return (
    <div className="workspace-view lease-wizard-page">
      <PageHeader
        eyebrow="Nouveau contrat"
        title="Préparez le dossier pas à pas."
        description="Vous pourrez tout relire avant de créer le contrat."
      />
      <ContextualGuide title="Aucun envoi pendant cette préparation">
        Cette étape crée un brouillon. Le PDF et la validation seront préparés depuis la fiche du
        contrat.
      </ContextualGuide>

      <div className="wizard-stepper" aria-label="Étapes du contrat">
        {["Logement & locataire", "Conditions", "Vérification"].map((label, index) => (
          <span className={index <= step ? "active" : ""} key={label}>
            <i>{index < step ? <Check size={14} /> : index + 1}</i>
            <strong>{label}</strong>
          </span>
        ))}
      </div>

      <Panel className="wizard-panel" elevated>
        {step === 0 && (
          <div className="wizard-fields">
            <div className="wizard-heading">
              <span>
                <Building2 size={20} />
              </span>
              <div>
                <h2>Quel logement, pour quel locataire ?</h2>
                <p>Seuls les éléments accessibles dans votre organisation sont proposés.</p>
              </div>
            </div>
            <label className="field">
              <span>Logement</span>
              <select
                value={draft.propertyId}
                onChange={(event) => selectProperty(event.target.value)}
              >
                <option value="">Choisir un logement</option>
                {properties.map((property) => (
                  <option value={property.id} key={property.id}>
                    {property.name} · {property.reference} · {property.city}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Locataire</span>
              <select
                value={draft.tenantId}
                onChange={(event) => update("tenantId", event.target.value)}
              >
                <option value="">Choisir un locataire</option>
                {tenants.map((tenant) => (
                  <option value={tenant.id} key={tenant.id}>
                    {tenant.firstName} {tenant.lastName} · {tenant.email}
                  </option>
                ))}
              </select>
            </label>
            {(properties.length === 0 || tenants.length === 0) && (
              <p className="form-alert">
                {properties.length === 0
                  ? "Ajoutez d’abord un logement."
                  : "Ajoutez d’abord un locataire à votre organisation."}
              </p>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="wizard-fields">
            <div className="wizard-heading">
              <span>
                <CircleDollarSign size={20} />
              </span>
              <div>
                <h2>Dates et montants</h2>
                <p>Vérifiez les conditions convenues avant de poursuivre.</p>
              </div>
            </div>
            <div className="resource-form__grid">
              <label className="field">
                <span>Date de début</span>
                <input
                  type="date"
                  value={draft.startsAt}
                  onChange={(event) => update("startsAt", event.target.value)}
                />
              </label>
              <label className="field">
                <span>Date de fin</span>
                <input
                  type="date"
                  min={draft.startsAt}
                  value={draft.endsAt}
                  onChange={(event) => update("endsAt", event.target.value)}
                />
              </label>
              <label className="field">
                <span>Loyer mensuel</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.monthlyRent}
                  onChange={(event) => update("monthlyRent", event.target.value)}
                />
              </label>
              <label className="field">
                <span>Dépôt de garantie</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.depositAmount}
                  onChange={(event) => update("depositAmount", event.target.value)}
                />
              </label>
              <label className="field">
                <span>Devise</span>
                <input value={draft.currency} readOnly aria-readonly="true" />
              </label>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="wizard-review">
            <div className="wizard-heading">
              <span>
                <FileCheck2 size={20} />
              </span>
              <div>
                <h2>Relisez avant de créer le brouillon</h2>
                <p>Le PDF ne sera préparé qu’après cette étape.</p>
              </div>
            </div>
            <dl>
              <div>
                <dt>Logement</dt>
                <dd>{selectedProperty?.name}</dd>
              </div>
              <div>
                <dt>Locataire</dt>
                <dd>
                  {selectedTenant?.firstName} {selectedTenant?.lastName}
                </dd>
              </div>
              <div>
                <dt>Période</dt>
                <dd>
                  {draft.startsAt ? formatDate(draft.startsAt) : "—"} →{" "}
                  {draft.endsAt ? formatDate(draft.endsAt) : "sans date de fin"}
                </dd>
              </div>
              <div>
                <dt>Loyer</dt>
                <dd>{formatCurrency(Number(draft.monthlyRent), draft.currency)}</dd>
              </div>
              <div>
                <dt>Dépôt</dt>
                <dd>{formatCurrency(Number(draft.depositAmount), draft.currency)}</dd>
              </div>
            </dl>
          </div>
        )}

        {error && (
          <p className="form-alert" role="alert">
            {error}
          </p>
        )}
        <div className="wizard-actions">
          {step > 0 ? (
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => setStep((value) => value - 1)}
              icon={<ArrowLeft size={16} />}
            >
              Retour
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => router.push("/espace/contrats")}>
              Annuler
            </Button>
          )}
          {step < 2 ? (
            <Button
              disabled={!canContinue}
              onClick={() => setStep((value) => value + 1)}
            >
              Continuer <ArrowRight size={16} />
            </Button>
          ) : (
            <Button
              disabled={pending}
              onClick={() => void submit()}
              icon={
                pending ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />
              }
            >
              {pending ? "Création…" : "Créer le brouillon"}
            </Button>
          )}
        </div>
      </Panel>
    </div>
  );
}
