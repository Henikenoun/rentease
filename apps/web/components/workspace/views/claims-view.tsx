"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Filter,
  Plus,
  Search,
  Sparkles,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ClaimCreateForm } from "@/components/workspace/forms/claim-create-form";
import { MetricCard } from "@/components/workspace/metric-card";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceEmpty, ResourceState } from "@/components/workspace/resource-state";
import { StatusBadge } from "@/components/workspace/status-badge";
import { useApiResource } from "@/hooks/use-api-resource";
import {
  claimPriorityLabels,
  claimStatusLabels,
  remainingSlaLabel,
} from "@/lib/claim-presenters";
import { formatDate } from "@/lib/formatters";
import { useAuth } from "@/providers/auth-provider";
import type { ApiClaim, ApiLease, PaginatedResponse } from "@/types/api";

const activeStatuses: ApiClaim["status"][] = ["OPEN", "IN_PROGRESS", "WAITING_TENANT"];

export function ClaimsView() {
  const { user } = useAuth();
  const isTenant = user?.role === "TENANT";
  const resource = useApiResource<PaginatedResponse<ApiClaim>>("/claims?limit=100");
  const leasesResource = useApiResource<PaginatedResponse<ApiLease>>(
    "/leases?limit=100",
    isTenant,
  );
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ApiClaim["status"] | "ALL">("ALL");
  const [priority, setPriority] = useState<ApiClaim["priority"] | "ALL">("ALL");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      if (params.get("nouvelle") === "1") setShowCreateForm(true);
      const requestedPriority = params.get("priorite");
      if (["LOW", "MEDIUM", "HIGH", "EMERGENCY"].includes(requestedPriority ?? "")) {
        setPriority(requestedPriority as ApiClaim["priority"]);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const claims = useMemo(() => resource.data?.data ?? [], [resource.data]);
  const activeLease = leasesResource.data?.data.find((lease) =>
    ["ACTIVE", "NOTICE"].includes(lease.status),
  );
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("fr");
    return claims.filter((claim) => {
      const matchesSearch =
        !term ||
        `${claim.title} ${claim.description} ${claim.lease.property.name} ${claim.tenant.firstName} ${claim.tenant.lastName}`
          .toLocaleLowerCase("fr")
          .includes(term);
      return (
        matchesSearch &&
        (status === "ALL" || claim.status === status) &&
        (priority === "ALL" || claim.priority === priority)
      );
    });
  }, [claims, priority, search, status]);

  if (resource.status !== "success" || !resource.data) {
    return (
      <div className="workspace-view">
        <PageHeader
          eyebrow="Demandes & interventions"
          title={isTenant ? "Mes demandes" : "Réclamations"}
          description="Ouverture des dossiers et de leur suivi."
        />
        <ResourceState
          status={resource.status}
          error={resource.error}
          onRetry={resource.reload}
          label="vos demandes"
        />
      </div>
    );
  }

  const active = claims.filter((claim) => activeStatuses.includes(claim.status)).length;
  const emergencies = claims.filter(
    (claim) => claim.priority === "EMERGENCY" && activeStatuses.includes(claim.status),
  ).length;
  const late = claims.filter(
    (claim) =>
      activeStatuses.includes(claim.status) && remainingSlaLabel(claim).state === "late",
  ).length;
  const resolved = claims.filter((claim) => ["RESOLVED", "CLOSED"].includes(claim.status)).length;

  return (
    <div className="workspace-view">
      <PageHeader
        eyebrow="Demandes & interventions"
        title={isTenant ? "Le suivi de vos demandes." : "Chaque demande, jusqu’à sa résolution."}
        description={
          isTenant
            ? `${active} demande${active > 1 ? "s" : ""} en cours pour votre logement.`
            : `${active} active${active > 1 ? "s" : ""} · ${emergencies} urgente${emergencies > 1 ? "s" : ""} · ${late} délai${late > 1 ? "s" : ""} dépassé${late > 1 ? "s" : ""}.`
        }
        actions={
          isTenant ? (
            <Button
              icon={<Plus size={16} />}
              disabled={!activeLease || leasesResource.status !== "success"}
              onClick={() => setShowCreateForm(true)}
            >
              Nouvelle demande
            </Button>
          ) : (
            <Link className="button button--primary" href="/espace/assistant">
              <Sparkles size={16} /> Ouvrir l’assistant
            </Link>
          )
        }
      />

      <ContextualGuide
        title={isTenant ? "Décrivez les faits simplement" : "Ouvrez un dossier pour agir"}
        action={
          isTenant
            ? { label: "Être guidé par l’assistant", href: "/espace/assistant" }
            : undefined
        }
      >
        {isTenant
          ? "Indiquez ce que vous observez, depuis quand et si vous voyez un danger. Vous pourrez relire avant l’envoi."
          : "La fiche détaillée réunit délai, responsable, rendez-vous, conversation et confirmation de résolution."}
      </ContextualGuide>

      {showCreateForm && activeLease && (
        <ClaimCreateForm
          leaseId={activeLease.id}
          propertyName={activeLease.property.name}
          onCancel={() => setShowCreateForm(false)}
          onCreated={() => {
            setShowCreateForm(false);
            resource.reload();
          }}
        />
      )}

      {!isTenant && (
        <div className="claims-kpis">
          <MetricCard
            label="Demandes actives"
            value={String(active)}
            trend={`${claims.length} au total`}
            trendDirection="neutral"
            detail="tous statuts"
            icon={<Wrench size={19} />}
          />
          <MetricCard
            label="Urgences"
            value={String(emergencies)}
            trend={emergencies > 0 ? "action immédiate" : "aucune urgence"}
            trendDirection="neutral"
            detail="dossiers actifs"
            icon={<AlertTriangle size={19} />}
            tone="coral"
          />
          <MetricCard
            label="Délais dépassés"
            value={String(late)}
            trend={late > 0 ? "à réorganiser" : "suivi à l’heure"}
            trendDirection="neutral"
            detail="selon la priorité"
            icon={<Clock3 size={19} />}
            tone="amber"
          />
          <MetricCard
            label="Résolues"
            value={String(resolved)}
            trend="historique chargé"
            trendDirection="neutral"
            detail="résolues ou fermées"
            icon={<CheckCircle2 size={19} />}
            tone="blue"
          />
        </div>
      )}

      {claims.length === 0 ? (
        <ResourceEmpty
          title={isTenant ? "Aucune demande pour le moment" : "La file est vide"}
          description={
            isTenant
              ? "Si un problème survient, l’assistant peut vous aider à préparer une demande claire."
              : "Les nouvelles demandes apparaîtront ici avec leur priorité et leur délai."
          }
          action={
            isTenant
              ? { label: "Être guidé", href: "/espace/assistant" }
              : { label: "Voir les logements", href: "/espace/biens" }
          }
        />
      ) : (
        <Panel className="claims-workspace">
          <div className="claims-toolbar">
            <label className="collection-search">
              <Search size={17} />
              <span className="sr-only">Rechercher une demande</span>
              <input
                type="search"
                placeholder="Titre, logement ou locataire…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label className="filter-select">
              <Filter size={15} />
              <span className="sr-only">Filtrer par statut</span>
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as ApiClaim["status"] | "ALL")
                }
              >
                <option value="ALL">Tous les statuts</option>
                {Object.entries(claimStatusLabels).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="filter-select">
              <AlertTriangle size={15} />
              <span className="sr-only">Filtrer par priorité</span>
              <select
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as ApiClaim["priority"] | "ALL")
                }
              >
                <option value="ALL">Toutes les priorités</option>
                {Object.entries(claimPriorityLabels).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {filtered.length === 0 ? (
            <ResourceEmpty
              title="Aucun dossier ne correspond"
              description="Modifiez la recherche ou les filtres."
            />
          ) : (
            <div className="claims-list">
              {filtered.map((claim) => {
                const sla = remainingSlaLabel(claim);
                return (
                  <Link href={`/espace/reclamations/${claim.id}`} key={claim.id}>
                    <span className={`claim-priority claim-priority--${claim.priority.toLowerCase()}`}>
                      {claimPriorityLabels[claim.priority]}
                    </span>
                    <div className="claims-list__main">
                      <span>
                        <small>{claim.lease.property.reference}</small>
                        {claim.source === "ASSISTANT" && (
                          <Badge tone="ai">
                            <Sparkles size={12} /> Préparée avec l’assistant
                          </Badge>
                        )}
                      </span>
                      <strong>{claim.title}</strong>
                      <p>
                        {claim.lease.property.name}
                        {!isTenant && ` · ${claim.tenant.firstName} ${claim.tenant.lastName}`}
                      </p>
                    </div>
                    <span className={`sla-pill sla-pill--${sla.state}`}>
                      <Clock3 size={14} /> {sla.label}
                    </span>
                    <StatusBadge status={claimStatusLabels[claim.status].toLocaleLowerCase("fr")} />
                    <time dateTime={claim.createdAt}>{formatDate(claim.createdAt)}</time>
                    <ArrowRight size={17} />
                  </Link>
                );
              })}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
