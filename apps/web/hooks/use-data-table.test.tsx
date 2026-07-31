import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDataTable } from "@/hooks/use-data-table";

interface Row {
  id: string;
  rent: number;
}

/** 12 lignes : de quoi obtenir 3 pages de 5 et vérifier les bornes. */
const rows: Row[] = Array.from({ length: 12 }, (_, index) => ({
  id: String(index + 1),
  rent: (index + 1) * 100,
}));

type Key = "rent";

function setup(minimumRent: number) {
  return renderHook(
    ({ threshold }: { threshold: number }) =>
      useDataTable<Row, Key>({
        rows,
        filterSignature: `rent>=${threshold}`,
        matches: (row) => row.rent >= threshold,
        sortValue: (row) => row.rent,
        defaultSort: { key: "rent", direction: "asc" },
      }),
    { initialProps: { threshold: minimumRent } },
  );
}

describe("useDataTable", () => {
  it("affiche 5 lignes par page et compte le total filtré", () => {
    const { result } = setup(0);

    expect(result.current.page.rows).toHaveLength(5);
    expect(result.current.page.pageCount).toBe(3);
    expect(result.current.filteredCount).toBe(12);
  });

  it("navigue entre les pages", () => {
    const { result } = setup(0);

    act(() => result.current.goToPage(3));

    expect(result.current.page.page).toBe(3);
    expect(result.current.page.rows).toHaveLength(2);
    expect(result.current.page.from).toBe(11);
    expect(result.current.page.to).toBe(12);
  });

  it("revient à la première page quand les filtres changent", () => {
    const { result, rerender } = setup(0);

    act(() => result.current.goToPage(3));
    expect(result.current.page.page).toBe(3);

    // Le filtre se resserre : rester en page 3 afficherait un tableau vide.
    rerender({ threshold: 1000 });

    expect(result.current.page.page).toBe(1);
    expect(result.current.filteredCount).toBe(3);
  });

  it("revient à la première page quand le tri change", () => {
    const { result } = setup(0);

    act(() => result.current.goToPage(2));
    act(() => result.current.requestSort("rent"));

    expect(result.current.sort.direction).toBe("desc");
    expect(result.current.page.page).toBe(1);
    expect(result.current.page.rows[0]?.rent).toBe(1200);
  });

  it("renvoie une page vide cohérente quand aucun résultat ne sort", () => {
    const { result } = setup(99_000);

    expect(result.current.page.rows).toHaveLength(0);
    expect(result.current.filteredCount).toBe(0);
    expect(result.current.page.pageCount).toBe(1);
    expect(result.current.page.from).toBe(0);
  });
});
