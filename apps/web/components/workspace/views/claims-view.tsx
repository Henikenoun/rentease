"use client";

import { AlertTriangle, CalendarClock, Eye, Plus, RotateCcw, Search, UserPlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ActionMenu } from "@/components/ui/action-menu";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { TablePagination } from "@/components/ui/table-pagination";
import { ClaimCreateForm } from "@/components/workspace/forms/claim-create-form";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceEmpty } from "@/components/workspace/resource-state";
import { useApiResource } from "@/hooks/use-api-resource";
import { useDataTable } from "@/hooks/use-data-table";
import {
  claimDueAt,
  claimPriorityLabels,
  claimPriorityOptions,
  claimPriorityRank,
  claimPriorityTones,
  claimStatusLabels,
  claimStatusOptions,
  claimStatusTones,
  isClaimOverdue,
  nextClaimAction,
  remainingSlaLabel,
} from "@/lib/claim-presenters";
import type { SortValue } from "@/lib/data-table";
import { formatDate } from "@/lib/formatters";
import { routes } from "@/lib/routes";
import { useAuth } from "@/providers/auth-provider";
import type { ApiClaim, ApiLease, PaginatedResponse } from "@/types/api";

type ClaimSortKey =
  | "urgency"
  | "reference"
  | "title"
  | "property"
  | "status"
  | "dueAt"
  | "createdAt";

interface ClaimFilters {
  search: string;
  priority: ApiClaim["priority"] | "ALL";
  status: ApiClaim["status"] | "ALL";
  overdueOnly: boolean;
}

const EMPTY_FILTERS: ClaimFilters = {
  search: "",
  priority: "ALL",
  status: "ALL",
  overdueOnly: false,
};

function assigneeOf(claim: ApiClaim) {
  return claim.assignedTo ?? claim.assignee ?? null;
}

function sortValueOf(claim: ApiClaim, key: ClaimSortKey): SortValue {
  switch (key) {
    case "urgency":
      // Le dépassement pèse plus que la priorité : un incident moyen en retard
      // remonte au-dessus d'une urgence encore dans les délais.
      return claimPriorityRank[claim.priority] * 10 + (isClaimOverdue(claim) ? 5 : 0);
    case "reference":
      return claim.lease.property.reference;
    case "title":
      return claim.title;
    case "property":
      return claim.lease.property.name;
    case "status":
      return claimStatusLabels[claim.status];
    case "dueAt":
      return claimDueAt(claim).getTime();
    case "createdAt":
      return new Date(claim.createdAt).getTime();
  }
}

export function ClaimsView() {
  const { user } = useAuth();
  const isTenant = user?.role === "TENANT";
  const [filters, setFilters] = useState<ClaimFilters>(EMPTY_FILTERS);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const resource = useApiResource<PaginatedResponse<ApiClaim>>("/claims?limit=100");
  const leasesResource = useApiResource<PaginatedResponse<ApiLease>>(
    "/leases?limit=100",
    isTenant,
  );

  // Les raccourcis « ?nouvelle=1 » et « ?priorite=… » restent des points
  // d'entrée existants depuis le tableau de bord et l'assistant.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      if (params.get("nouvelle") === "1") setShowCreateForm(true);
      const requested = params.get("priorite");
      if (requested && requested in claimPriorityLabels) {
        setFilters((current) => ({
          ...current,
          priority: requested as ApiClaim["priority"],
        }));
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const claims = useMemo(() => resource.data?.data ?? [], [resource.data]);
  const activeLease = leasesResource.data?.data.find((lease) =>
    ["ACTIVE", "NOTICE"].includes(lease.status),
  );
  const isFiltered =
    filters.search.trim() !== "" ||
    filters.priority !== "ALL" ||
    filters.status !== "ALL" ||
    filters.overdueOnly;

  const table = useDataTable<ApiClaim, ClaimSortKey>({
    rows: claims,
    filterSignature: `${filters.search}|${filters.priority}|${filters.status}|${filters.overdueOnly}`,
    matches: (claim) => {
      const term = filters.search.trim().toLocaleLowerCase("fr");
      const haystack =
        `${claim.title} ${claim.description} ${claim.lease.property.name} ${claim.lease.property.reference} ${claim.tenant.firstName} ${claim.tenant.lastName}`.toLocaleLowerCase(
          "fr",
        );
      if (term && !haystack.includes(term)) return false;
      if (filters.priority !== "ALL" && claim.priority !== filters.priority) return false;
      if (filters.status !== "ALL" && claim.status !== filters.status) return false;
      if (filters.overdueOnly && !isClaimOverdue(claim)) return false;
      return true;
    },
    sortValue: sortValueOf,
    // Urgences et dépassements en tête par défaut.
    defaultSort: { key: "urgency", direction: "desc" },
  });

  const columns: DataTableColumn<ApiClaim, ClaimSortKey>[] = [
    {
      id: "priority",
      header: "Priorité",
      sortKey: "urgency",
      cell: (claim) => (
        <span className="cell-status" data-tone={claimPriorityTones[claim.priority]}>
          {claim.priority === "EMERGENCY" && <AlertTriangle size={11} aria-hidden="true" />}
          {claimPriorityLabels[claim.priority]}
        </span>
      ),
    },
    {
      id: "reference",
      header: "Référence",
      sortKey: "reference",
      secondary: true,
      cell: (claim) => <span className="is-numeric">{claim.lease.property.reference}</span>,
    },
    {
      id: "title",
      header: "Réclamation",
      sortKey: "title",
      cell: (claim) => <span className="data-table__primary">{claim.title}</span>,
    },
    {
      id: "property",
      header: "Logement",
      sortKey: "property",
      cell: (claim) => <span className="data-table__primary">{claim.lease.property.name}</span>,
    },
    {
      id: "tenant",
      header: "Locataire",
      secondary: true,
      cell: (claim) => (
        <span className="data-table__primary">
          {claim.tenant.firstName} {claim.tenant.lastName}
        </span>
      ),
    },
    {
      id: "assignee",
      header: "Responsable",
      secondary: true,
      cell: (claim) => {
        const assignee = assigneeOf(claim);
        return assignee ? (
          <span className="data-table__primary">
            {assignee.firstName} {assignee.lastName}
          </span>
        ) : (
          <span className="data-table__secondary">Non assignée</span>
        );
      },
    },
    {
      id: "status",
      header: "Statut",
      sortKey: "status",
      cell: (claim) => (
        <span className="cell-status" data-tone={claimStatusTones[claim.status]}>
          {claimStatusLabels[claim.status]}
        </span>
      ),
    },
    {
      id: "dueAt",
      header: "Échéance",
      sortKey: "dueAt",
      cell: (claim) => {
        const sla = remainingSlaLabel(claim);
        return sla.state === "late" ? (
          <span className="cell-overdue">
            <AlertTriangle size={11} aria-hidden="true" />
            {sla.label}
          </span>
        ) : (
          <span className="data-table__secondary">{sla.label}</span>
        );
      },
    },
    {
      id: "createdAt",
      header: "Créée le",
      sortKey: "createdAt",
      secondary: true,
      cell: (claim) => (
        <span className="is-numeric">
          {formatDate(claim.createdAt, { day: "2-digit", month: "short" })}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      align: "end",
      cell: (claim) => (
        <div className="data-table__actions">
          <Link
            className="button button--secondary button--sm"
            href={routes.workspace.claim(claim.id)}
          >
            {nextClaimAction(claim)}
          </Link>
          <ActionMenu
            label={`Actions pour la réclamation ${claim.title}`}
            items={[
              {
                label: "Ouvrir le dossier",
                icon: <Eye size={14} aria-hidden="true" />,
                href: routes.workspace.claim(claim.id),
              },
              {
                label: "Assigner un responsable",
                icon: <UserPlus size={14} aria-hidden="true" />,
                href: routes.workspace.claim(claim.id),
              },
              {
                label: "Planifier une intervention",
                icon: <CalendarClock size={14} aria-hidden="true" />,
                href: routes.workspace.claim(claim.id),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="workspace-view">
      <PageHeader
        title={isTenant ? "Mes demandes" : "Réclamations"}
        description={
          isTenant
            ? "Suivez l’avancement de vos demandes."
            : `${claims.length} demande${claims.length > 1 ? "s" : ""} suivie${claims.length > 1 ? "s" : ""}.`
        }
        actions={
          isTenant && activeLease ? (
            <button
              className="button button--primary button--sm"
              type="button"
              onClick={() => setShowCreateForm((value) => !value)}
              aria-expanded={showCreateForm}
            >
              <Plus size={14} aria-hidden="true" />
              {showCreateForm ? "Fermer le formulaire" : "Nouvelle demande"}
            </button>
          ) : undefined
        }
      />

      {isTenant && showCreateForm && activeLease && (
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

      <div className="table-toolbar">
        <label className="table-toolbar__search">
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Rechercher une réclamation</span>
          <input
            type="search"
            placeholder="Objet, logement ou locataire…"
            value={filters.search}
            onChange={(event) =>
              setFilters((current) => ({ ...current, search: event.target.value }))
            }
          />
        </label>

        <label className="table-filter">
          <span className="sr-only">Filtrer par priorité</span>
          <select
            value={filters.priority}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                priority: event.target.value as ClaimFilters["priority"],
              }))
            }
          >
            <option value="ALL">Toutes les priorités</option>
            {claimPriorityOptions.map(({ value, label }) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="table-filter">
          <span className="sr-only">Filtrer par statut</span>
          <select
            value={filters.status}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                status: event.target.value as ClaimFilters["status"],
              }))
            }
          >
            <option value="ALL">Tous les statuts</option>
            {claimStatusOptions.map(({ value, label }) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="table-filter">
          <input
            type="checkbox"
            checked={filters.overdueOnly}
            onChange={(event) =>
              setFilters((current) => ({ ...current, overdueOnly: event.target.checked }))
            }
          />
          En dépassement
        </label>

        {isFiltered && (
          <button
            className="table-toolbar__reset"
            type="button"
            onClick={() => setFilters(EMPTY_FILTERS)}
          >
            <RotateCcw size={13} aria-hidden="true" />
            Réinitialiser les filtres
          </button>
        )}
      </div>

      <DataTable
        caption="Liste des réclamations"
        columns={columns}
        rows={table.page.rows}
        rowKey={(claim) => claim.id}
        sort={table.sort}
        onSort={table.requestSort}
        status={resource.status}
        error={resource.error}
        onRetry={resource.reload}
        isFiltered={isFiltered}
        emptyState={
          <ResourceEmpty
            title={isTenant ? "Aucune demande en cours" : "Aucune réclamation"}
            description={
              isTenant
                ? "Décrivez votre besoin pour ouvrir un dossier."
                : "Les demandes de vos locataires apparaîtront ici."
            }
          />
        }
        filteredEmptyState={
          <ResourceEmpty
            title="Aucune réclamation ne correspond"
            description="Modifiez la recherche, la priorité ou le statut."
          />
        }
      />

      {resource.status === "success" && table.filteredCount > 0 && (
        <TablePagination page={table.page} onPageChange={table.goToPage} noun="demande" />
      )}
    </div>
  );
}
