/**
 * Moteur de table : tri, pagination et bornes d'affichage.
 *
 * Volontairement sans React ni dépendance au DOM, pour que la logique de
 * filtrage et de pagination reste déterministe et testable seule. L'adaptateur
 * est côté client ; le jour où l'API expose ces filtres, seul le hook change,
 * pas la signature des composants.
 */

/** Contrats et réclamations affichent exactement 5 lignes par page. */
export const TABLE_PAGE_SIZE = 5;

export type SortDirection = "asc" | "desc";

export interface SortState<TKey extends string> {
  readonly key: TKey;
  readonly direction: SortDirection;
}

/** Valeur comparable extraite d'une ligne pour une colonne triable. */
export type SortValue = string | number | null | undefined;

export interface TablePage<TRow> {
  readonly rows: readonly TRow[];
  /** Page effective, toujours ramenée dans les bornes disponibles. */
  readonly page: number;
  readonly pageCount: number;
  readonly total: number;
  /** Index humain du premier élément affiché (0 quand la page est vide). */
  readonly from: number;
  readonly to: number;
}

function isEmptyValue(value: SortValue): boolean {
  return value === null || value === undefined || value === "";
}

/**
 * Compare deux valeurs non vides. Les chaînes suivent l'ordre français et
 * traitent les nombres inclus (« Lot 2 » avant « Lot 10 »).
 */
export function compareValues(left: SortValue, right: SortValue): number {
  if (typeof left === "number" && typeof right === "number") {
    return left - right;
  }
  return String(left).localeCompare(String(right), "fr", {
    numeric: true,
    sensitivity: "base",
  });
}

/**
 * Trie sans muter la source. Les valeurs absentes sont toujours reléguées en
 * fin de liste, quel que soit le sens : une échéance manquante ne doit pas
 * remonter en tête sur un tri décroissant.
 */
export function sortRows<TRow, TKey extends string>(
  rows: readonly TRow[],
  sort: SortState<TKey>,
  valueOf: (row: TRow, key: TKey) => SortValue,
): TRow[] {
  const factor = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => {
    const a = valueOf(left, sort.key);
    const b = valueOf(right, sort.key);
    const aEmpty = isEmptyValue(a);
    const bEmpty = isEmptyValue(b);
    if (aEmpty || bEmpty) {
      if (aEmpty && bEmpty) return 0;
      return aEmpty ? 1 : -1;
    }
    return compareValues(a, b) * factor;
  });
}

/**
 * Découpe une page. Une page demandée hors bornes est ramenée dans la plage
 * valide plutôt que de renvoyer une liste vide.
 */
export function paginate<TRow>(
  rows: readonly TRow[],
  page: number,
  pageSize: number = TABLE_PAGE_SIZE,
): TablePage<TRow> {
  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
  const start = (current - 1) * pageSize;
  const slice = rows.slice(start, start + pageSize);

  return {
    rows: slice,
    page: current,
    pageCount,
    total,
    from: total === 0 ? 0 : start + 1,
    to: start + slice.length,
  };
}

/**
 * Numéros de page à afficher, fenêtre glissante centrée sur la page courante.
 */
export function pageNumbers(page: number, pageCount: number, span = 5): number[] {
  if (pageCount <= span) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }
  const half = Math.floor(span / 2);
  const start = Math.min(Math.max(1, page - half), pageCount - span + 1);
  return Array.from({ length: span }, (_, index) => start + index);
}

/** « 1–5 sur 15 ». Renvoie un libellé explicite quand aucune ligne ne sort. */
export function describeRange(page: TablePage<unknown>, noun: string): string {
  if (page.total === 0) {
    return `Aucun ${noun}`;
  }
  return `${page.from}–${page.to} sur ${page.total}`;
}

/**
 * Bascule le sens d'une colonne, ou active la colonne demandée dans son sens
 * par défaut lorsqu'elle n'était pas la colonne de tri.
 */
export function toggleSort<TKey extends string>(
  current: SortState<TKey>,
  key: TKey,
  initialDirection: SortDirection = "asc",
): SortState<TKey> {
  if (current.key !== key) {
    return { key, direction: initialDirection };
  }
  return { key, direction: current.direction === "asc" ? "desc" : "asc" };
}
