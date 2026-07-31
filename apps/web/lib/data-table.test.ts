import { describe, expect, it } from "vitest";
import {
  TABLE_PAGE_SIZE,
  compareValues,
  describeRange,
  pageNumbers,
  paginate,
  sortRows,
  toggleSort,
  type SortState,
} from "@/lib/data-table";

interface Row {
  id: string;
  rent: number;
  tenant: string;
  endsAt: number | null;
}

const rows: Row[] = [
  { id: "1", rent: 900, tenant: "Trabelsi", endsAt: 300 },
  { id: "2", rent: 1500, tenant: "ayari", endsAt: null },
  { id: "3", rent: 1200, tenant: "Gharbi", endsAt: 100 },
  { id: "4", rent: 700, tenant: "Mansour", endsAt: 200 },
  { id: "5", rent: 2000, tenant: "Khelifi", endsAt: null },
  { id: "6", rent: 1100, tenant: "Dridi", endsAt: 400 },
  { id: "7", rent: 1800, tenant: "Baccouche", endsAt: 500 },
];

type Key = "rent" | "tenant" | "endsAt";
const valueOf = (row: Row, key: Key) => row[key];

describe("pagination", () => {
  it("découpe exactement 5 lignes par page", () => {
    const page = paginate(rows, 1);

    expect(TABLE_PAGE_SIZE).toBe(5);
    expect(page.rows).toHaveLength(5);
    expect(page.pageCount).toBe(2);
    expect(page.total).toBe(7);
  });

  it("expose des bornes lisibles pour le compteur", () => {
    expect(describeRange(paginate(rows, 1), "contrat")).toBe("1–5 sur 7");
    // La dernière page est partielle : la borne haute suit le contenu réel.
    expect(describeRange(paginate(rows, 2), "contrat")).toBe("6–7 sur 7");
  });

  it("ramène une page hors bornes dans la plage valide", () => {
    expect(paginate(rows, 99).page).toBe(2);
    expect(paginate(rows, 0).page).toBe(1);
    expect(paginate(rows, -3).page).toBe(1);
  });

  it("reste cohérente sur un résultat vide", () => {
    const page = paginate([], 1);

    expect(page.rows).toHaveLength(0);
    expect(page.pageCount).toBe(1);
    expect(page.from).toBe(0);
    expect(page.to).toBe(0);
    expect(describeRange(page, "contrat")).toBe("Aucun contrat");
  });

  it("propose une fenêtre glissante de numéros de page", () => {
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3]);
    expect(pageNumbers(6, 10)).toEqual([4, 5, 6, 7, 8]);
    expect(pageNumbers(10, 10)).toEqual([6, 7, 8, 9, 10]);
  });
});

describe("tri", () => {
  it("trie les montants dans les deux sens sans muter la source", () => {
    const ascending = sortRows(rows, { key: "rent", direction: "asc" }, valueOf);
    const descending = sortRows(rows, { key: "rent", direction: "desc" }, valueOf);

    expect(ascending.map((row) => row.rent)).toEqual([700, 900, 1100, 1200, 1500, 1800, 2000]);
    expect(descending.map((row) => row.rent)).toEqual([2000, 1800, 1500, 1200, 1100, 900, 700]);
    expect(rows[0]?.rent).toBe(900);
  });

  it("ignore la casse et les accents sur le texte", () => {
    const sorted = sortRows(rows, { key: "tenant", direction: "asc" }, valueOf);

    expect(sorted[0]?.tenant).toBe("ayari");
    expect(sorted[1]?.tenant).toBe("Baccouche");
  });

  it("relègue les valeurs absentes en fin de liste quel que soit le sens", () => {
    const ascending = sortRows(rows, { key: "endsAt", direction: "asc" }, valueOf);
    const descending = sortRows(rows, { key: "endsAt", direction: "desc" }, valueOf);

    expect(ascending.slice(-2).every((row) => row.endsAt === null)).toBe(true);
    expect(descending.slice(-2).every((row) => row.endsAt === null)).toBe(true);
  });

  it("compare les chaînes contenant des nombres dans l'ordre humain", () => {
    expect(compareValues("Lot 2", "Lot 10")).toBeLessThan(0);
  });

  it("bascule le sens, ou active une nouvelle colonne", () => {
    const current: SortState<Key> = { key: "rent", direction: "asc" };

    expect(toggleSort(current, "rent")).toEqual({ key: "rent", direction: "desc" });
    expect(toggleSort(current, "tenant")).toEqual({ key: "tenant", direction: "asc" });
    expect(toggleSort(current, "tenant", "desc")).toEqual({
      key: "tenant",
      direction: "desc",
    });
  });
});

describe("filtrage puis pagination", () => {
  const filtered = rows.filter((row) => row.rent >= 1200);

  it("pagine le résultat filtré, pas la source", () => {
    const page = paginate(filtered, 1);

    expect(page.total).toBe(4);
    expect(page.pageCount).toBe(1);
    expect(describeRange(page, "contrat")).toBe("1–4 sur 4");
  });

  it("ne renvoie aucune ligne quand le filtre exclut tout", () => {
    const page = paginate(
      rows.filter((row) => row.rent > 9000),
      1,
    );

    expect(page.rows).toHaveLength(0);
    expect(page.total).toBe(0);
  });
});
