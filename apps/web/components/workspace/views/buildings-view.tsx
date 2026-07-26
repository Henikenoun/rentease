"use client";

import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleDollarSign,
  Layers3,
  Plus,
  Search,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { PropertyMediaVisual } from "@/components/properties/property-media-visual";
import { Badge } from "@/components/ui/badge";
import { MetricCard } from "@/components/workspace/metric-card";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceEmpty, ResourceState } from "@/components/workspace/resource-state";
import { useApiResource } from "@/hooks/use-api-resource";
import { formatCurrency } from "@/lib/formatters";
import { groupPropertiesByBuilding } from "@/lib/property-groups";
import type { ApiProperty, PaginatedResponse } from "@/types/api";

export function BuildingsView() {
  const resource = useApiResource<PaginatedResponse<ApiProperty>>("/properties?limit=100");
  const [search, setSearch] = useState("");
  const groups = useMemo(
    () => groupPropertiesByBuilding(resource.data?.data ?? []),
    [resource.data],
  );
  const filtered = useMemo(() => {
    const value = search.trim().toLocaleLowerCase("fr");
    if (!value) return groups;
    return groups.filter((group) =>
      `${group.name} ${group.reference} ${group.address}`
        .toLocaleLowerCase("fr")
        .includes(value),
    );
  }, [groups, search]);

  if (resource.status !== "success" || !resource.data) {
    return (
      <div className="workspace-view">
        <PageHeader
          eyebrow="Portefeuille"
          title="Immeubles & étages"
          description="Vos adresses et leurs logements, organisés sans perdre le fil."
        />
        <ResourceState
          status={resource.status}
          error={resource.error}
          onRetry={resource.reload}
          label="vos immeubles"
        />
      </div>
    );
  }

  const unitCount = groups.reduce((total, group) => total + group.properties.length, 0);
  const occupied = groups.reduce((total, group) => total + group.occupied, 0);
  const maintenance = groups.reduce((total, group) => total + group.maintenance, 0);
  const currency = groups[0]?.currency ?? "TND";
  const potential = groups.reduce((total, group) => total + group.monthlyPotential, 0);

  return (
    <div className="workspace-view">
      <PageHeader
        eyebrow="Portefeuille"
        title="Vos immeubles, étage par étage."
        description={`${groups.length} adresse${groups.length > 1 ? "s" : ""} · ${unitCount} logement${unitCount > 1 ? "s" : ""} suivi${unitCount > 1 ? "s" : ""}.`}
        actions={
          <Link className="button button--primary" href="/espace/biens?creation=1">
            <Plus size={16} /> Ajouter un logement
          </Link>
        }
      />

      <ContextualGuide
        title="Pourquoi regrouper par immeuble ?"
        action={{ label: "Voir tous les logements", href: "/espace/biens" }}
      >
        Vous repérez immédiatement les étages, les logements disponibles et les interventions à
        coordonner à la même adresse.
      </ContextualGuide>

      {groups.length === 0 ? (
        <ResourceEmpty
          title="Votre premier immeuble commence par un logement"
          description="Ajoutez une adresse et son premier lot. Les étages se construiront automatiquement."
          action={{ label: "Ajouter un logement", href: "/espace/biens?creation=1" }}
        />
      ) : (
        <>
          <div className="building-kpis">
            <MetricCard
              label="Logements suivis"
              value={String(unitCount)}
              trend={`${occupied} occupé${occupied > 1 ? "s" : ""}`}
              trendDirection="neutral"
              detail={`${unitCount - occupied} autre${unitCount - occupied > 1 ? "s" : ""} statut${unitCount - occupied > 1 ? "s" : ""}`}
              icon={<Building2 size={20} />}
            />
            <MetricCard
              label="Revenu mensuel potentiel"
              value={formatCurrency(potential, currency)}
              trend="tous les logements"
              trendDirection="neutral"
              detail="hors charges"
              icon={<CircleDollarSign size={20} />}
              tone="blue"
            />
            <MetricCard
              label="À surveiller"
              value={String(maintenance)}
              trend={maintenance > 0 ? "en maintenance" : "aucun blocage"}
              trendDirection="neutral"
              detail="dans le portefeuille"
              icon={maintenance > 0 ? <Wrench size={20} /> : <CheckCircle2 size={20} />}
              tone={maintenance > 0 ? "coral" : "sage"}
            />
          </div>

          <div className="collection-toolbar building-toolbar">
            <label className="collection-search">
              <Search size={17} />
              <span className="sr-only">Rechercher une adresse</span>
              <input
                type="search"
                placeholder="Nom, adresse ou référence…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>

          {filtered.length === 0 ? (
            <ResourceEmpty
              title="Aucune adresse trouvée"
              description="Essayez un nom d’immeuble, une ville ou une référence."
            />
          ) : (
            <div className="building-grid">
              {filtered.map((group) => (
                <Link className="building-card" href={`/espace/immeubles/${group.id}`} key={group.id}>
                  <PropertyMediaVisual
                    compact
                    media={group.coverMedia}
                    name={group.name}
                    floor={Math.max(...group.floors)}
                    unitNumber={`${group.properties.length}`}
                  />
                  <div className="building-card__body">
                    <div>
                      <Badge tone={group.maintenance > 0 ? "warning" : "success"}>
                        {group.maintenance > 0
                          ? `${group.maintenance} intervention${group.maintenance > 1 ? "s" : ""}`
                          : "Situation stable"}
                      </Badge>
                      <h2>{group.name}</h2>
                      <p>{group.address}</p>
                    </div>
                    <div className="building-card__metrics">
                      <span>
                        <Layers3 size={17} />
                        <strong>{group.floors.length}</strong>
                        <small>niveau{group.floors.length > 1 ? "x" : ""}</small>
                      </span>
                      <span>
                        <Building2 size={17} />
                        <strong>{group.properties.length}</strong>
                        <small>logement{group.properties.length > 1 ? "s" : ""}</small>
                      </span>
                      <span>
                        <CheckCircle2 size={17} />
                        <strong>{group.occupied}</strong>
                        <small>occupé{group.occupied > 1 ? "s" : ""}</small>
                      </span>
                    </div>
                    <div className="building-card__footer">
                      <span>{formatCurrency(group.monthlyPotential, group.currency)} / mois</span>
                      <span>
                        Explorer les étages <ArrowRight size={15} />
                      </span>
                    </div>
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
