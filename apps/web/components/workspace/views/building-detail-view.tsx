"use client";

import { ArrowLeft, ArrowRight, Building2, Layers3, MapPin, Wrench } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { PropertyMediaVisual } from "@/components/properties/property-media-visual";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceEmpty, ResourceState } from "@/components/workspace/resource-state";
import { StatusBadge } from "@/components/workspace/status-badge";
import { useApiResource } from "@/hooks/use-api-resource";
import { formatCurrency } from "@/lib/formatters";
import { floorLabel, groupPropertiesByBuilding } from "@/lib/property-groups";
import type { ApiProperty, PaginatedResponse } from "@/types/api";

export function BuildingDetailView({ buildingId }: { buildingId: string }) {
  const resource = useApiResource<PaginatedResponse<ApiProperty>>("/properties?limit=100");
  const group = useMemo(() => {
    const groups = groupPropertiesByBuilding(resource.data?.data ?? []);
    return groups.find(
      (item) =>
        item.id === buildingId ||
        item.properties.some((property) => property.id === buildingId),
    );
  }, [buildingId, resource.data]);

  if (resource.status !== "success") {
    return (
      <div className="workspace-view">
        <PageHeader eyebrow="Immeuble" title="Ouverture de l’adresse…" />
        <ResourceState
          status={resource.status}
          error={resource.error}
          onRetry={resource.reload}
          label="cet immeuble"
        />
      </div>
    );
  }

  if (!group) {
    return (
      <div className="workspace-view">
        <Link className="back-link" href="/espace/immeubles">
          <ArrowLeft size={16} /> Retour aux immeubles
        </Link>
        <ResourceEmpty
          title="Adresse introuvable"
          description="Elle a peut-être été déplacée ou vous n’y avez plus accès."
          action={{ label: "Voir le portefeuille", href: "/espace/immeubles" }}
        />
      </div>
    );
  }

  const byFloor = new Map<number, ApiProperty[]>();
  for (const property of group.properties) {
    const floor = property.floor ?? 0;
    byFloor.set(floor, [...(byFloor.get(floor) ?? []), property]);
  }

  return (
    <div className="workspace-view">
      <Link className="back-link" href="/espace/immeubles">
        <ArrowLeft size={16} /> Retour aux immeubles
      </Link>
      <PageHeader
        eyebrow={group.reference}
        title={group.name}
        description={group.address}
        actions={
          <Link className="button button--primary" href="/espace/biens?creation=1">
            Ajouter un logement
          </Link>
        }
      />

      <div className="building-detail-hero">
        <PropertyMediaVisual
          media={group.coverMedia}
          name={group.name}
          floor={Math.max(...group.floors)}
          unitNumber={`${group.properties.length}`}
        />
        <Panel className="building-detail-summary" elevated>
          <Badge tone={group.maintenance > 0 ? "warning" : "success"}>
            {group.maintenance > 0 ? "Intervention à coordonner" : "Situation stable"}
          </Badge>
          <h2>Vue d’ensemble</h2>
          <p>
            <MapPin size={16} /> {group.address}
          </p>
          <dl>
            <div>
              <dt>Logements</dt>
              <dd>{group.properties.length}</dd>
            </div>
            <div>
              <dt>Niveaux</dt>
              <dd>{group.floors.length}</dd>
            </div>
            <div>
              <dt>Occupés</dt>
              <dd>{group.occupied}</dd>
            </div>
            <div>
              <dt>Disponibles</dt>
              <dd>{group.available}</dd>
            </div>
          </dl>
          <span className="building-detail-summary__revenue">
            <small>Revenu mensuel potentiel</small>
            <strong>{formatCurrency(group.monthlyPotential, group.currency)}</strong>
          </span>
        </Panel>
      </div>

      <ContextualGuide title="Naviguez comme dans l’immeuble">
        Chaque niveau regroupe ses lots. Ouvrez un logement pour consulter son contrat, ses
        paiements et ses demandes.
      </ContextualGuide>

      <div className="floor-stack">
        {[...byFloor.entries()]
          .sort(([left], [right]) => right - left)
          .map(([floor, properties]) => (
            <section className="floor-section" key={floor}>
              <div className="floor-section__heading">
                <span>
                  <Layers3 size={19} />
                </span>
                <div>
                  <h2>{floorLabel(floor)}</h2>
                  <p>
                    {properties.length} logement{properties.length > 1 ? "s" : ""}
                  </p>
                </div>
              </div>
              <div className="floor-unit-grid">
                {properties.map((property) => (
                  <Link href={`/espace/biens/${property.id}`} key={property.id}>
                    <span className="floor-unit-grid__icon">
                      <Building2 size={19} />
                    </span>
                    <span>
                      <strong>{property.unitNumber ? `Lot ${property.unitNumber}` : property.name}</strong>
                      <small>
                        {property.propertyType ?? "Logement"} · {property.areaSqm ? `${property.areaSqm} m²` : property.reference}
                      </small>
                    </span>
                    {property.openClaimsCount ? (
                      <span className="floor-unit-grid__warning">
                        <Wrench size={14} /> {property.openClaimsCount}
                      </span>
                    ) : (
                      <StatusBadge
                        status={
                          property.status === "OCCUPIED"
                            ? "occupé"
                            : property.status === "AVAILABLE"
                              ? "disponible"
                              : property.status === "MAINTENANCE"
                                ? "maintenance"
                                : "archivé"
                        }
                      />
                    )}
                    <ArrowRight size={16} />
                  </Link>
                ))}
              </div>
            </section>
          ))}
      </div>
    </div>
  );
}
