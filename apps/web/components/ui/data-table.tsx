"use client";

import { AlertTriangle, ArrowDown, ArrowUp, ChevronsUpDown, RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { SortState } from "@/lib/data-table";

export interface DataTableColumn<TRow, TKey extends string> {
  readonly id: string;
  readonly header: string;
  /** Renseignée uniquement pour les colonnes triables. */
  readonly sortKey?: TKey;
  readonly align?: "start" | "end";
  /** Les colonnes secondaires disparaissent en premier sur écran étroit. */
  readonly secondary?: boolean;
  readonly cell: (row: TRow) => ReactNode;
}

interface DataTableProps<TRow, TKey extends string> {
  /** Résumé lu par les lecteurs d'écran ; jamais purement décoratif. */
  readonly caption: string;
  readonly columns: readonly DataTableColumn<TRow, TKey>[];
  readonly rows: readonly TRow[];
  readonly rowKey: (row: TRow) => string;
  readonly sort: SortState<TKey>;
  readonly onSort: (key: TKey) => void;
  readonly status: "idle" | "loading" | "success" | "error";
  readonly error?: string | null;
  readonly onRetry?: () => void;
  readonly emptyState: ReactNode;
  /** Distingue « rien à afficher » de « aucun résultat pour ces filtres ». */
  readonly isFiltered?: boolean;
  readonly filteredEmptyState?: ReactNode;
}

const SORT_LABEL: Record<"asc" | "desc", string> = {
  asc: "croissant",
  desc: "décroissant",
};

export function DataTable<TRow, TKey extends string>({
  caption,
  columns,
  rows,
  rowKey,
  sort,
  onSort,
  status,
  error,
  onRetry,
  emptyState,
  isFiltered = false,
  filteredEmptyState,
}: DataTableProps<TRow, TKey>) {
  if (status === "loading" || status === "idle") {
    return (
      <div className="data-table__state" role="status">
        <span className="data-table__spinner" aria-hidden="true" />
        Chargement…
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="data-table__state data-table__state--error" role="alert">
        <AlertTriangle size={18} aria-hidden="true" />
        <p>{error ?? "Ces données n’ont pas pu être chargées."}</p>
        {onRetry && (
          <button className="button button--secondary button--sm" type="button" onClick={onRetry}>
            <RotateCw size={14} aria-hidden="true" />
            Réessayer
          </button>
        )}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="data-table__state">
        {isFiltered ? (filteredEmptyState ?? emptyState) : emptyState}
      </div>
    );
  }

  return (
    <div className="data-table__scroll" tabIndex={0} role="region" aria-label={caption}>
      <table className="data-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const active = column.sortKey !== undefined && sort.key === column.sortKey;
              const ariaSort = active
                ? sort.direction === "asc"
                  ? "ascending"
                  : "descending"
                : column.sortKey
                  ? "none"
                  : undefined;

              return (
                <th
                  className={cn(
                    column.align === "end" && "is-end",
                    column.secondary && "is-secondary",
                  )}
                  key={column.id}
                  scope="col"
                  aria-sort={ariaSort}
                >
                  {column.sortKey ? (
                    <button
                      className={cn("data-table__sort", active && "is-active")}
                      type="button"
                      onClick={() => onSort(column.sortKey as TKey)}
                      aria-label={
                        active
                          ? `${column.header} — tri ${SORT_LABEL[sort.direction]}, changer le sens`
                          : `Trier par ${column.header}`
                      }
                    >
                      {column.header}
                      {active ? (
                        sort.direction === "asc" ? (
                          <ArrowUp size={12} aria-hidden="true" />
                        ) : (
                          <ArrowDown size={12} aria-hidden="true" />
                        )
                      ) : (
                        <ChevronsUpDown size={12} aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td
                  className={cn(
                    column.align === "end" && "is-end",
                    column.secondary && "is-secondary",
                  )}
                  key={column.id}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
