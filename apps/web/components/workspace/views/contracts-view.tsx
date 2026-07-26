"use client";

import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  FileClock,
  FileText,
  Plus,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { MetricCard } from "@/components/workspace/metric-card";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceEmpty, ResourceState } from "@/components/workspace/resource-state";
import { StatusBadge } from "@/components/workspace/status-badge";
import { useApiResource } from "@/hooks/use-api-resource";
import { acknowledgementLabels } from "@/lib/document-presenters";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { useAuth } from "@/providers/auth-provider";
import type { ApiLease, PaginatedResponse } from "@/types/api";

const leaseLabels: Record<ApiLease["status"], string> = {
  DRAFT: "brouillon",
  ACTIVE: "actif",
  NOTICE: "à renouveler",
  ENDED: "terminé",
  CANCELLED: "annulé",
  ARCHIVED: "archivé",
};

export function ContractsView() {
  const { user } = useAuth();
  const isTenant = user?.role === "TENANT";
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ApiLease["status"] | "ALL">("ALL");
  const resource = useApiResource<PaginatedResponse<ApiLease>>("/leases?limit=100");

  const leases = useMemo(() => resource.data?.data ?? [], [resource.data]);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("fr");
    return leases.filter((lease) => {
      const matches =
        !term ||
        `${lease.property.name} ${lease.property.reference} ${lease.tenant.firstName} ${lease.tenant.lastName}`
          .toLocaleLowerCase("fr")
          .includes(term);
      return matches && (status === "ALL" || lease.status === status);
    });
  }, [leases, search, status]);

  if (resource.status !== "success" || !resource.data) {
    return (
      <div className="workspace-view">
        <PageHeader
          eyebrow="Contrats"
          title={isTenant ? "Mon contrat" : "Contrats & validations"}
          description="Ouverture de vos dossiers locatifs."
        />
        <ResourceState
          status={resource.status}
          error={resource.error}
          onRetry={resource.reload}
          label="vos contrats"
        />
      </div>
    );
  }

  const active = leases.filter((lease) => ["ACTIVE", "NOTICE"].includes(lease.status)).length;
  const draft = leases.filter((lease) => lease.status === "DRAFT").length;
  const awaitingAcknowledgement = leases.filter((lease) =>
    ["SENT", "VIEWED", "PARTIALLY_SIGNED"].includes(lease.signatureStatus ?? ""),
  ).length;
  const acknowledged = leases.filter(
    (lease) => lease.signatureStatus === "SIGNED",
  ).length;

  return (
    <div className="workspace-view">
      <PageHeader
        eyebrow="Cycle locatif"
        title={isTenant ? "Votre contrat, sans zone d’ombre." : "Des contrats prêts à être suivis."}
        description={
          isTenant
            ? "Consultez les conditions, documents et validations de votre location."
            : `${leases.length} contrat${leases.length > 1 ? "s" : ""} · ${active} en cours · ${draft} brouillon${draft > 1 ? "s" : ""}.`
        }
        actions={
          !isTenant ? (
            <Link className="button button--primary" href="/espace/contrats/nouveau">
              <Plus size={16} /> Préparer un contrat
            </Link>
          ) : undefined
        }
      />

      <ContextualGuide
        title={isTenant ? "Vous savez toujours où en est votre dossier" : "Un contrat suit un parcours clair"}
        action={{ label: "Ouvrir le coffre documentaire", href: "/espace/documents" }}
      >
        {isTenant
          ? "Les versions, consultations et accusés de réception restent visibles dans la fiche."
          : "Préparation, contrôle, envoi pour validation et accusé de réception sont séparés et datés."}
      </ContextualGuide>

      {!isTenant && leases.length > 0 && (
        <div className="contract-kpis">
          <MetricCard
            label="Contrats en cours"
            value={String(active)}
            trend={`${leases.length} dossiers`}
            trendDirection="neutral"
            detail="dans le portefeuille"
            icon={<FileCheck2 size={19} />}
          />
          <MetricCard
            label="Brouillons"
            value={String(draft)}
            trend={draft > 0 ? "à finaliser" : "aucun brouillon"}
            trendDirection="neutral"
            detail="avant validation"
            icon={<FileClock size={19} />}
            tone="amber"
          />
          <MetricCard
            label="Validations en cours"
            value={String(awaitingAcknowledgement)}
            trend="accusé attendu"
            trendDirection="neutral"
            detail="documents envoyés"
            icon={<CalendarClock size={19} />}
            tone="blue"
          />
          <MetricCard
            label="Accusés reçus"
            value={String(acknowledged)}
            trend="preuves disponibles"
            trendDirection="neutral"
            detail="dossiers terminés"
            icon={<CheckCircle2 size={19} />}
          />
        </div>
      )}

      {leases.length === 0 ? (
        <ResourceEmpty
          title={isTenant ? "Aucun contrat disponible" : "Préparez votre premier contrat"}
          description={
            isTenant
              ? "Votre gestionnaire pourra publier votre dossier depuis son espace."
              : "Choisissez un logement et un locataire, puis relisez les conditions avant validation."
          }
          action={
            isTenant
              ? { label: "Demander de l’aide", href: "/espace/assistant" }
              : { label: "Préparer maintenant", href: "/espace/contrats/nouveau" }
          }
        />
      ) : (
        <Panel className="contracts-panel">
          {!isTenant && (
            <div className="contracts-toolbar">
              <label className="collection-search">
                <Search size={17} />
                <span className="sr-only">Rechercher un contrat</span>
                <input
                  type="search"
                  placeholder="Logement, locataire ou référence…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <label className="filter-select">
                <FileText size={15} />
                <span className="sr-only">Filtrer par statut</span>
                <select
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as ApiLease["status"] | "ALL")
                  }
                >
                  <option value="ALL">Tous les statuts</option>
                  {Object.entries(leaseLabels).map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {filtered.length === 0 ? (
            <ResourceEmpty
              title="Aucun contrat ne correspond"
              description="Modifiez votre recherche ou le statut."
            />
          ) : (
            <div className="contracts-list">
              {filtered.map((lease) => (
                <Link href={`/espace/contrats/${lease.id}`} key={lease.id}>
                  <span className="contracts-list__icon">
                    <FileText size={21} />
                  </span>
                  <div className="contracts-list__identity">
                    <span>
                      <small>{lease.property.reference}</small>
                      <StatusBadge status={leaseLabels[lease.status]} />
                    </span>
                    <strong>{lease.property.name}</strong>
                    <p>
                      {lease.tenant.firstName} {lease.tenant.lastName}
                    </p>
                  </div>
                  <span className="contracts-list__period">
                    <small>Période</small>
                    <strong>
                      {formatDate(lease.startsAt, { month: "short", year: "numeric" })} →{" "}
                      {lease.endsAt
                        ? formatDate(lease.endsAt, { month: "short", year: "numeric" })
                        : "durée ouverte"}
                    </strong>
                  </span>
                  <span className="contracts-list__rent">
                    <small>Loyer</small>
                    <strong>{formatCurrency(Number(lease.monthlyRent), lease.currency)}</strong>
                  </span>
                  <Badge
                    tone={
                      lease.signatureStatus === "SIGNED"
                        ? "success"
                        : lease.signatureStatus
                          ? "info"
                          : "neutral"
                    }
                  >
                    {lease.signatureStatus
                      ? acknowledgementLabels[lease.signatureStatus]
                      : "Validation à préparer"}
                  </Badge>
                  <ArrowRight size={17} />
                </Link>
              ))}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
