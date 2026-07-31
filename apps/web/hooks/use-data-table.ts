"use client";

import { useCallback, useMemo, useState } from "react";
import {
  paginate,
  sortRows,
  toggleSort,
  TABLE_PAGE_SIZE,
  type SortDirection,
  type SortState,
  type SortValue,
  type TablePage,
} from "@/lib/data-table";

interface UseDataTableOptions<TRow, TKey extends string> {
  readonly rows: readonly TRow[];
  /**
   * Empreinte des filtres actifs. Toute modification ramène à la première
   * page : rester en page 3 après avoir restreint le résultat afficherait un
   * tableau vide sans raison visible.
   */
  readonly filterSignature: string;
  readonly matches: (row: TRow) => boolean;
  readonly sortValue: (row: TRow, key: TKey) => SortValue;
  readonly defaultSort: SortState<TKey>;
  readonly pageSize?: number;
}

interface DataTableState<TRow, TKey extends string> {
  readonly page: TablePage<TRow>;
  readonly sort: SortState<TKey>;
  readonly requestSort: (key: TKey, initialDirection?: SortDirection) => void;
  readonly goToPage: (page: number) => void;
  /** Lignes retenues par les filtres, avant découpe en pages. */
  readonly filteredCount: number;
}

export function useDataTable<TRow, TKey extends string>({
  rows,
  filterSignature,
  matches,
  sortValue,
  defaultSort,
  pageSize = TABLE_PAGE_SIZE,
}: UseDataTableOptions<TRow, TKey>): DataTableState<TRow, TKey> {
  const [sort, setSort] = useState<SortState<TKey>>(defaultSort);
  const [requestedPage, setRequestedPage] = useState(1);
  const [appliedSignature, setAppliedSignature] = useState(filterSignature);

  // Ajustement d'état pendant le rendu : c'est la forme recommandée pour
  // dériver un état d'une entrée qui change. Un effet provoquerait un rendu
  // supplémentaire, et un affichage transitoire sur la mauvaise page.
  if (appliedSignature !== filterSignature) {
    setAppliedSignature(filterSignature);
    setRequestedPage(1);
  }

  const visible = useMemo(() => {
    const filtered = rows.filter((row) => matches(row));
    return sortRows(filtered, sort, sortValue);
    // `matches` et `sortValue` sont des fonctions recréées à chaque rendu ;
    // l'empreinte des filtres et l'état de tri décrivent le résultat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, filterSignature, sort]);

  const page = useMemo(
    () => paginate(visible, requestedPage, pageSize),
    [visible, requestedPage, pageSize],
  );

  const requestSort = useCallback(
    (key: TKey, initialDirection: SortDirection = "asc") => {
      setSort((current) => toggleSort(current, key, initialDirection));
      setRequestedPage(1);
    },
    [],
  );

  const goToPage = useCallback((next: number) => {
    setRequestedPage(Math.max(1, Math.trunc(next) || 1));
  }, []);

  return {
    page,
    sort,
    requestSort,
    goToPage,
    filteredCount: visible.length,
  };
}
