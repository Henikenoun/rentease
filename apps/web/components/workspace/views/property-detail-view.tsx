"use client";

import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  CircleDollarSign,
  FileText,
  Home,
  MapPin,
  MessageSquareWarning,
  Ruler,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { PropertyGallery } from "@/components/properties/property-gallery";
import { PropertyMediaManager } from "@/components/properties/property-media-manager";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceEmpty, ResourceState } from "@/components/workspace/resource-state";
import { StatusBadge } from "@/components/workspace/status-badge";
import { useApiResource } from "@/hooks/use-api-resource";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { useAuth } from "@/providers/auth-provider";
import type { ApiProperty } from "@/types/api";

function statusLabel(status: ApiProperty["status"]) {
  return status === "OCCUPIED"
    ? "occupé"
    : status === "AVAILABLE"
      ? "disponible"
      : status === "MAINTENANCE"
        ? "maintenance"
        : "archivé";
}

export function PropertyDetailView({ propertyId }: { propertyId: string }) {
  const { user } = useAuth();
  const [tab, setTab] = useState<"overview" | "location" | "history">("overview");
  const resource = useApiResource<ApiProperty>(`/properties/${propertyId}`);

  if (resource.status !== "success" || !resource.data) {
    return (
      <div className="workspace-view">
        <Link className="back-link" href="/espace/biens">
          <ArrowLeft size={16} /> Retour aux logements
        </Link>
        <ResourceState
          status={resource.status}
          error={resource.error}
          onRetry={resource.reload}
          label="ce logement"
        />
      </div>
    );
  }

  const property = resource.data;
  const leases = property.leases ?? [];
  const activeLease =
    property.activeLease ??
    leases.find((lease) => ["ACTIVE", "NOTICE"].includes(lease.status)) ??
    null;
  const address = [
    property.addressLine1,
    property.addressLine2,
    property.postalCode,
    property.city,
  ]
    .filter(Boolean)
    .join(", ");
  const features = [
    property.propertyType,
    property.areaSqm ? `${property.areaSqm} m²` : null,
    property.rooms ? `${property.rooms} pièce${property.rooms > 1 ? "s" : ""}` : null,
    property.bedrooms
      ? `${property.bedrooms} chambre${property.bedrooms > 1 ? "s" : ""}`
      : null,
    property.furnished === true ? "Meublé" : null,
  ].filter(Boolean) as string[];
  const isTenant = user?.role === "TENANT";

  return (
    <div className="workspace-view">
      <Link className="back-link" href="/espace/biens">
        <ArrowLeft size={16} /> Retour aux logements
      </Link>
      <PageHeader
        eyebrow={property.reference}
        title={property.name}
        description={address}
        actions={
          <Link
            className="button button--primary"
            href={isTenant ? "/espace/assistant" : "/espace/reclamations"}
          >
            {isTenant ? <Sparkles size={16} /> : <MessageSquareWarning size={16} />}
            {isTenant ? "Demander de l’aide" : "Voir les demandes"}
          </Link>
        }
      />

      <div className="property-detail-hero">
        <PropertyGallery
          name={property.name}
          floor={property.floor}
          media={property.media}
          unitNumber={property.unitNumber}
        />
        <Panel className="property-detail-identity" elevated>
          <div className="property-detail-identity__badges">
            <StatusBadge status={statusLabel(property.status)} />
            {property.building && <Badge tone="neutral">{property.building.name}</Badge>}
          </div>
          <h2>{property.unitNumber ? `Lot ${property.unitNumber}` : property.name}</h2>
          <p>
            <MapPin size={16} /> {address}
          </p>
          <div className="property-detail-identity__features">
            {features.length > 0 ? (
              features.map((feature) => <span key={feature}>{feature}</span>)
            ) : (
              <span>Caractéristiques à compléter</span>
            )}
          </div>
          <div className="property-detail-identity__rent">
            <span>
              <small>Loyer mensuel</small>
              <strong>{formatCurrency(Number(property.monthlyRent), property.currency)}</strong>
            </span>
            <span>
              <small>Étage</small>
              <strong>{property.floor ?? "—"}</strong>
            </span>
          </div>
        </Panel>
      </div>

      <nav className="detail-tabs" aria-label="Sections de la fiche">
        {[
          { id: "overview" as const, label: "Vue d’ensemble" },
          { id: "location" as const, label: "Location en cours" },
          { id: "history" as const, label: "Historique" },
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
        <>
          <div className="property-overview-grid">
            <Panel>
            <div className="panel-heading">
              <div>
                <span>Caractéristiques</span>
                <h2>Le logement</h2>
              </div>
              <Home size={20} className="panel-heading__icon" />
            </div>
            <dl className="detail-list">
              <div>
                <dt>
                  <Building2 size={16} /> Type
                </dt>
                <dd>{property.propertyType ?? "À compléter"}</dd>
              </div>
              <div>
                <dt>
                  <Ruler size={16} /> Surface
                </dt>
                <dd>{property.areaSqm ? `${property.areaSqm} m²` : "À compléter"}</dd>
              </div>
              <div>
                <dt>Pièces</dt>
                <dd>{property.rooms ?? "À compléter"}</dd>
              </div>
              <div>
                <dt>Équipements</dt>
                <dd>
                  {property.amenities?.length
                    ? property.amenities.join(", ")
                    : "Aucun équipement renseigné"}
                </dd>
              </div>
            </dl>
            </Panel>
            <Panel>
            <div className="panel-heading">
              <div>
                <span>Situation</span>
                <h2>Ce qui compte maintenant</h2>
              </div>
            </div>
            <div className="property-situation">
              <span>
                <CircleDollarSign size={19} />
                <div>
                  <strong>{formatCurrency(Number(property.monthlyRent), property.currency)}</strong>
                  <small>Loyer mensuel</small>
                </div>
              </span>
              <span>
                <FileText size={19} />
                <div>
                  <strong>{activeLease ? "Contrat en cours" : "Aucun contrat en cours"}</strong>
                  <small>
                    {activeLease?.endsAt
                      ? `Jusqu’au ${formatDate(activeLease.endsAt)}`
                      : "Consultez la section location"}
                  </small>
                </div>
              </span>
              <span>
                <MessageSquareWarning size={19} />
                <div>
                  <strong>{property.openClaimsCount ?? 0} demande ouverte</strong>
                  <small>Interventions liées à ce logement</small>
                </div>
              </span>
            </div>
            </Panel>
          </div>
          {!isTenant && (
            <PropertyMediaManager
              media={property.media}
              onChanged={resource.reload}
              propertyId={property.id}
              propertyName={property.name}
            />
          )}
        </>
      )}

      {tab === "location" &&
        (activeLease ? (
          <Panel className="active-location-card" elevated>
            <span className="active-location-card__icon">
              <FileText size={23} />
            </span>
            <div>
              <Badge tone="success">Contrat {activeLease.status === "NOTICE" ? "en préavis" : "en cours"}</Badge>
              <h2>Location active</h2>
              <p>
                Du {formatDate(activeLease.startsAt)}{" "}
                {activeLease.endsAt ? `au ${formatDate(activeLease.endsAt)}` : "sans date de fin renseignée"}.
              </p>
            </div>
            <Link className="button button--secondary" href={`/espace/contrats/${activeLease.id}`}>
              Ouvrir le contrat <ArrowRight size={16} />
            </Link>
          </Panel>
        ) : (
          <ResourceEmpty
            title="Aucune location en cours"
            description={
              isTenant
                ? "Votre gestionnaire pourra compléter votre contrat."
                : "Préparez un contrat pour rattacher un locataire à ce logement."
            }
            action={
              isTenant
                ? { label: "Demander de l’aide", href: "/espace/assistant" }
                : { label: "Préparer un contrat", href: `/espace/contrats/nouveau?bien=${property.id}` }
            }
          />
        ))}

      {tab === "history" && (
        <Panel>
          <div className="panel-heading">
            <div>
              <span>Chronologie</span>
              <h2>Historique du logement</h2>
            </div>
            <CalendarDays size={20} className="panel-heading__icon" />
          </div>
          {leases.length > 0 ? (
            <div className="simple-timeline">
              {leases.map((lease) => (
                <Link href={`/espace/contrats/${lease.id}`} key={lease.id}>
                  <span />
                  <div>
                    <strong>Contrat {lease.status.toLocaleLowerCase("fr")}</strong>
                    <p>
                      {formatDate(lease.startsAt)} →{" "}
                      {lease.endsAt ? formatDate(lease.endsAt) : "en cours"}
                    </p>
                  </div>
                  <ArrowRight size={15} />
                </Link>
              ))}
            </div>
          ) : (
            <p className="chart-empty">Les contrats et changements importants apparaîtront ici.</p>
          )}
        </Panel>
      )}

      <ContextualGuide
        title="Une information manque ?"
        action={{ label: "Ouvrir l’assistant", href: "/espace/assistant" }}
      >
        L’assistant peut vous guider vers la bonne fiche ou préparer une demande à confirmer.
      </ContextualGuide>
    </div>
  );
}
