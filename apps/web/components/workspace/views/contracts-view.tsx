"use client";

import { Eye, FileDown, Plus, RotateCcw, Search, Send } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ActionMenu } from "@/components/ui/action-menu";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { TablePagination } from "@/components/ui/table-pagination";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceEmpty } from "@/components/workspace/resource-state";
import { useApiResource } from "@/hooks/use-api-resource";
import { useDataTable } from "@/hooks/use-data-table";
import type { SortValue } from "@/lib/data-table";
import {
  isExpiringSoon,
  leaseStatusLabels,
  leaseStatusOptions,
  leaseStatusTones,
  nextLeaseAction,
} from "@/lib/lease-presenters";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { routes } from "@/lib/routes";
import { useAuth } from "@/providers/auth-provider";
import type { ApiLease, PaginatedResponse } from "@/types/api";

type ContractSortKey = "reference" | "property" | "tenant" | "status" | "startsAt" | "endsAt" | "rent";

interface ContractFilters {
  search: string;
  status: ApiLease["status"] | "ALL";
  expiringOnly: boolean;
}

const EMPTY_FILTERS: ContractFilters = {
  search: "",
  status: "ALL",
  expiringOnly: false,
};

function sortValueOf(lease: ApiLease, key: ContractSortKey): SortValue {
  switch (key) {
    case "reference":
      return lease.property.reference;
    case "property":
      return lease.property.name;
    case "tenant":
      return `${lease.tenant.lastName} ${lease.tenant.firstName}`;
    case "status":
      return leaseStatusLabels[lease.status];
    case "startsAt":
      return new Date(lease.startsAt).getTime();
    case "endsAt":
      return lease.endsAt ? new Date(lease.endsAt).getTime() : null;
    case "rent":
      return Number(lease.monthlyRent);
  }
}

export function ContractsView() {
  const { user } = useAuth();
  const isTenant = user?.role === "TENANT";
  const [filters, setFilters] = useState<ContractFilters>(EMPTY_FILTERS);
  const resource = useApiResource<PaginatedResponse<ApiLease>>("/leases?limit=100");

  const leases = useMemo(() => resource.data?.data ?? [], [resource.data]);
  const isFiltered =
    filters.search.trim() !== "" || filters.status !== "ALL" || filters.expiringOnly;

  const table = useDataTable<ApiLease, ContractSortKey>({
    rows: leases,
    filterSignature: `${filters.search}|${filters.status}|${filters.expiringOnly}`,
    matches: (lease) => {
      const term = filters.search.trim().toLocaleLowerCase("fr");
      const haystack =
        `${lease.property.name} ${lease.property.reference} ${lease.tenant.firstName} ${lease.tenant.lastName}`.toLocaleLowerCase(
          "fr",
        );
      if (term && !haystack.includes(term)) return false;
      if (filters.status !== "ALL" && lease.status !== filters.status) return false;
      if (filters.expiringOnly && !isExpiringSoon(lease)) return false;
      return true;
    },
    sortValue: sortValueOf,
    defaultSort: { key: "startsAt", direction: "desc" },
  });

  const columns: DataTableColumn<ApiLease, ContractSortKey>[] = [
    {
      id: "reference",
      header: "Référence",
      sortKey: "reference",
      cell: (lease) => <span className="is-numeric">{lease.property.reference}</span>,
    },
    {
      id: "property",
      header: "Logement",
      sortKey: "property",
      cell: (lease) => (
        <>
          <span className="data-table__primary">{lease.property.name}</span>
          <span className="data-table__secondary">{lease.property.city}</span>
        </>
      ),
    },
    {
      id: "tenant",
      header: "Locataire",
      sortKey: "tenant",
      cell: (lease) => (
        <span className="data-table__primary">
          {lease.tenant.firstName} {lease.tenant.lastName}
        </span>
      ),
    },
    {
      id: "status",
      header: "Statut",
      sortKey: "status",
      cell: (lease) => (
        <span className="cell-status" data-tone={leaseStatusTones[lease.status]}>
          {leaseStatusLabels[lease.status]}
        </span>
      ),
    },
    {
      id: "startsAt",
      header: "Début",
      sortKey: "startsAt",
      secondary: true,
      cell: (lease) => (
        <span className="is-numeric">
          {formatDate(lease.startsAt, { month: "short", year: "numeric" })}
        </span>
      ),
    },
    {
      id: "endsAt",
      header: "Fin",
      sortKey: "endsAt",
      secondary: true,
      cell: (lease) => (
        <span className="is-numeric">
          {lease.endsAt
            ? formatDate(lease.endsAt, { month: "short", year: "numeric" })
            : "Durée ouverte"}
        </span>
      ),
    },
    {
      id: "rent",
      header: "Loyer",
      sortKey: "rent",
      align: "end",
      cell: (lease) => (
        <span className="is-numeric">
          {formatCurrency(Number(lease.monthlyRent), lease.currency)}
        </span>
      ),
    },
    {
      id: "nextAction",
      header: "Prochaine action",
      secondary: true,
      cell: (lease) => {
        const action = nextLeaseAction(lease);
        return (
          <span className="cell-status" data-tone={action.tone}>
            {action.label}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      align: "end",
      cell: (lease) => (
        <div className="data-table__actions">
          <Link
            className="button button--secondary button--sm"
            href={routes.workspace.contract(lease.id)}
          >
            Ouvrir
          </Link>
          <ActionMenu
            label={`Actions pour le contrat ${lease.property.reference}`}
            items={[
              {
                label: "Voir le dossier",
                icon: <Eye size={14} aria-hidden="true" />,
                href: routes.workspace.contract(lease.id),
              },
              {
                label: "Documents du bail",
                icon: <FileDown size={14} aria-hidden="true" />,
                href: routes.workspace.documents,
              },
              {
                label: "Envoyer pour validation",
                icon: <Send size={14} aria-hidden="true" />,
                href: routes.workspace.contract(lease.id),
                disabled: lease.status === "DRAFT",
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
        title={isTenant ? "Mon contrat" : "Contrats"}
        description={
          isTenant
            ? "Conditions, documents et validations de votre location."
            : `${leases.length} contrat${leases.length > 1 ? "s" : ""} dans le portefeuille.`
        }
        actions={
          !isTenant ? (
            <Link className="button button--primary button--sm" href={routes.workspace.newContract}>
              <Plus size={14} aria-hidden="true" /> Préparer un contrat
            </Link>
          ) : undefined
        }
      />

      {!isTenant && (
        <div className="table-toolbar">
          <label className="table-toolbar__search">
            <Search size={15} aria-hidden="true" />
            <span className="sr-only">Rechercher un contrat</span>
            <input
              type="search"
              placeholder="Logement, locataire ou référence…"
              value={filters.search}
              onChange={(event) =>
                setFilters((current) => ({ ...current, search: event.target.value }))
              }
            />
          </label>

          <label className="table-filter">
            <span className="sr-only">Filtrer par statut</span>
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  status: event.target.value as ContractFilters["status"],
                }))
              }
            >
              <option value="ALL">Tous les statuts</option>
              {leaseStatusOptions.map(({ value, label }) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="table-filter">
            <input
              type="checkbox"
              checked={filters.expiringOnly}
              onChange={(event) =>
                setFilters((current) => ({ ...current, expiringOnly: event.target.checked }))
              }
            />
            Échéance proche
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
      )}

      <DataTable
        caption="Liste des contrats de location"
        columns={columns}
        rows={table.page.rows}
        rowKey={(lease) => lease.id}
        sort={table.sort}
        onSort={table.requestSort}
        status={resource.status}
        error={resource.error}
        onRetry={resource.reload}
        isFiltered={isFiltered}
        emptyState={
          <ResourceEmpty
            title={isTenant ? "Aucun contrat disponible" : "Préparez votre premier contrat"}
            description={
              isTenant
                ? "Votre gestionnaire publiera votre dossier depuis son espace."
                : "Choisissez un logement et un locataire, puis relisez les conditions."
            }
            action={
              isTenant
                ? { label: "Demander de l’aide", href: routes.workspace.assistant }
                : { label: "Préparer maintenant", href: routes.workspace.newContract }
            }
          />
        }
        filteredEmptyState={
          <ResourceEmpty
            title="Aucun contrat ne correspond"
            description="Modifiez la recherche, le statut ou l’échéance."
          />
        }
      />

      {resource.status === "success" && table.filteredCount > 0 && (
        <TablePagination page={table.page} onPageChange={table.goToPage} noun="contrat" />
      )}
    </div>
  );
}
