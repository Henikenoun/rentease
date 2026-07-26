"use client";

import {
  ArrowRight,
  CheckCircle2,
  Home,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Search,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { PropertyMediaVisual } from "@/components/properties/property-media-visual";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { PropertyCreateForm } from "@/components/workspace/forms/property-create-form";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceEmpty, ResourceState } from "@/components/workspace/resource-state";
import { StatusBadge } from "@/components/workspace/status-badge";
import { useApiResource } from "@/hooks/use-api-resource";
import { formatCurrency } from "@/lib/formatters";
import { useAuth } from "@/providers/auth-provider";
import type { ApiProperty, PaginatedResponse } from "@/types/api";

const statuses: Array<{ value: ApiProperty["status"] | "ALL"; label: string }> = [
  { value: "ALL", label: "Tous" },
  { value: "OCCUPIED", label: "Occupés" },
  { value: "AVAILABLE", label: "Disponibles" },
  { value: "MAINTENANCE", label: "Maintenance" },
];

function localizedStatus(status: ApiProperty["status"]) {
  return status === "OCCUPIED"
    ? "occupé"
    : status === "AVAILABLE"
      ? "disponible"
      : status === "MAINTENANCE"
        ? "maintenance"
        : "archivé";
}

export function PropertiesView() {
  const { user } = useAuth();
  const isTenant = user?.role === "TENANT";
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ApiProperty["status"] | "ALL">("ALL");
  const [display, setDisplay] = useState<"cards" | "list">("cards");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const resource = useApiResource<PaginatedResponse<ApiProperty>>("/properties?limit=100");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (new URLSearchParams(window.location.search).get("creation") === "1") {
        setShowCreateForm(true);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const listedProperties = useMemo(() => {
    const values = resource.data?.data ?? [];
    const normalizedSearch = search.trim().toLocaleLowerCase("fr");
    return values.filter((property) => {
      const matchesStatus = status === "ALL" || property.status === status;
      const matchesSearch =
        !normalizedSearch ||
        [
          property.name,
          property.addressLine1,
          property.city,
          property.reference,
          property.unitNumber,
          property.building?.name,
        ]
          .filter(Boolean)
          .some((value) => value?.toLocaleLowerCase("fr").includes(normalizedSearch));
      return matchesStatus && matchesSearch;
    });
  }, [resource.data, search, status]);

  if (resource.status !== "success" || !resource.data) {
    return (
      <div className="workspace-view">
        <PageHeader
          eyebrow={isTenant ? "Votre location" : "Portefeuille"}
          title={isTenant ? "Mon logement" : "Tous les logements"}
          description="Ouverture des informations de votre espace."
        />
        <ResourceState
          status={resource.status}
          error={resource.error}
          onRetry={resource.reload}
          label={isTenant ? "votre logement" : "vos logements"}
        />
      </div>
    );
  }

  if (isTenant) {
    const currentProperty = listedProperties[0] ?? resource.data.data[0];
    return (
      <div className="workspace-view">
        <PageHeader
          eyebrow="Mon logement"
          title={currentProperty?.name ?? "Votre logement"}
          description="Adresse, caractéristiques, contrat et demandes au même endroit."
          actions={
            currentProperty ? (
              <Link className="button button--primary" href="/espace/assistant">
                <Wrench size={16} /> Signaler un problème
              </Link>
            ) : undefined
          }
        />
        <ContextualGuide
          title="Besoin d’une information ?"
          action={{ label: "Voir mon contrat", href: "/espace/contrats" }}
        >
          Ouvrez la fiche du logement pour retrouver les détails utiles et l’historique partagé
          avec votre gestionnaire.
        </ContextualGuide>
        {!currentProperty ? (
          <ResourceEmpty
            title="Aucun logement rattaché"
            description="Votre gestionnaire doit d’abord rattacher votre contrat à ce compte."
            action={{ label: "Demander de l’aide", href: "/espace/assistant" }}
          />
        ) : (
          <Link className="tenant-property-card" href={`/espace/biens/${currentProperty.id}`}>
            <PropertyMediaVisual
              name={currentProperty.name}
              floor={currentProperty.floor}
              media={currentProperty.coverMedia}
              unitNumber={currentProperty.unitNumber}
            />
            <Panel className="tenant-property-card__content" elevated>
              <StatusBadge status={localizedStatus(currentProperty.status)} />
              <h2>{currentProperty.name}</h2>
              <p>
                <MapPin size={16} />{" "}
                {[currentProperty.addressLine1, currentProperty.city].join(", ")}
              </p>
              <dl>
                <div>
                  <dt>Référence</dt>
                  <dd>{currentProperty.reference}</dd>
                </div>
                <div>
                  <dt>Étage</dt>
                  <dd>{currentProperty.floor ?? "Non précisé"}</dd>
                </div>
                <div>
                  <dt>Type</dt>
                  <dd>{currentProperty.propertyType ?? "Logement"}</dd>
                </div>
                <div>
                  <dt>Loyer mensuel</dt>
                  <dd>
                    {formatCurrency(
                      Number(currentProperty.monthlyRent),
                      currentProperty.currency,
                    )}
                  </dd>
                </div>
              </dl>
              <span className="tenant-property-card__link">
                Ouvrir la fiche complète <ArrowRight size={16} />
              </span>
            </Panel>
          </Link>
        )}
      </div>
    );
  }

  const total = resource.data.meta.total;
  const available = resource.data.data.filter(
    (property) => property.status === "AVAILABLE",
  ).length;
  const maintenance = resource.data.data.filter(
    (property) => property.status === "MAINTENANCE",
  ).length;

  return (
    <div className="workspace-view">
      <PageHeader
        eyebrow="Portefeuille"
        title="Tous vos logements."
        description={`${total} logement${total > 1 ? "s" : ""} · ${available} disponible${available > 1 ? "s" : ""} · ${maintenance} en maintenance.`}
        actions={
          <Button icon={<Plus size={16} />} onClick={() => setShowCreateForm(true)}>
            Ajouter un logement
          </Button>
        }
      />

      <ContextualGuide
        title="Vous gérez plusieurs logements à la même adresse ?"
        action={{ label: "Explorer par immeuble", href: "/espace/immeubles" }}
      >
        La vue immeubles les regroupe automatiquement par bâtiment et étage pour faciliter les
        interventions.
      </ContextualGuide>

      {showCreateForm && (
        <PropertyCreateForm
          onCancel={() => setShowCreateForm(false)}
          onCreated={() => {
            setShowCreateForm(false);
            resource.reload();
          }}
        />
      )}

      {resource.data.data.length === 0 ? (
        <ResourceEmpty
          title="Ajoutez votre premier logement"
          description="Commencez par l’adresse, la référence et le loyer. Vous compléterez sa fiche ensuite."
          action={{ label: "Ajouter maintenant", onClick: () => setShowCreateForm(true) }}
        />
      ) : (
        <>
          <div className="collection-toolbar collection-toolbar--complete">
            <label className="collection-search">
              <Search size={17} />
              <span className="sr-only">Rechercher un logement</span>
              <input
                type="search"
                placeholder="Nom, adresse, lot ou référence…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <div className="filter-pills" role="group" aria-label="Filtrer par statut">
              {statuses.map((item) => (
                <button
                  type="button"
                  key={item.value}
                  aria-pressed={status === item.value}
                  onClick={() => setStatus(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="view-toggle" role="group" aria-label="Changer l’affichage">
              <button
                type="button"
                aria-label="Affichage en cartes"
                aria-pressed={display === "cards"}
                onClick={() => setDisplay("cards")}
              >
                <LayoutGrid size={17} />
              </button>
              <button
                type="button"
                aria-label="Affichage en liste"
                aria-pressed={display === "list"}
                onClick={() => setDisplay("list")}
              >
                <List size={17} />
              </button>
            </div>
          </div>

          {listedProperties.length === 0 ? (
            <ResourceEmpty
              title="Aucun logement ne correspond"
              description="Modifiez la recherche ou choisissez un autre statut."
            />
          ) : (
            <div className={display === "cards" ? "property-grid property-grid--real" : "property-list"}>
              {listedProperties.map((property) => (
                <Link
                  className={display === "cards" ? "property-card property-card--real" : "property-list__row"}
                  href={`/espace/biens/${property.id}`}
                  key={property.id}
                >
                  <PropertyMediaVisual
                    compact
                    name={property.name}
                    floor={property.floor}
                    media={property.coverMedia}
                    unitNumber={property.unitNumber}
                  />
                  <div className="property-card__body">
                    <div className="property-card__heading">
                      <StatusBadge status={localizedStatus(property.status)} />
                      {property.openClaimsCount ? (
                        <Badge tone="warning">
                          <Wrench size={13} /> {property.openClaimsCount} à suivre
                        </Badge>
                      ) : (
                        <Badge tone="success">
                          <CheckCircle2 size={13} /> À jour
                        </Badge>
                      )}
                    </div>
                    <h2>{property.name}</h2>
                    <p>
                      <MapPin size={14} /> {property.addressLine1}, {property.city}
                    </p>
                    <div className="property-card__facts">
                      <span>
                        <Home size={15} />
                        {property.unitNumber ? `Lot ${property.unitNumber}` : property.reference}
                        {property.floor !== null && property.floor !== undefined
                          ? ` · étage ${property.floor}`
                          : ""}
                      </span>
                      <strong>
                        {formatCurrency(Number(property.monthlyRent), property.currency)}
                        <small>/mois</small>
                      </strong>
                    </div>
                    <span className="property-card__open">
                      Voir la fiche <ArrowRight size={15} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
