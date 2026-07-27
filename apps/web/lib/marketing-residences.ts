import { floorLabel } from "@/lib/property-groups";

/**
 * Contenu de la page publique. Les logements réels ne sont jamais exposés sans
 * authentification : cette vitrine décrit le produit, elle ne lit pas l'API.
 */

export type ResidenceAccent = "brand" | "accent" | "mint" | "amber" | "blue";

export type ResidenceUnitStatus = "occupied" | "available";

export interface ResidenceUnit {
  reference: string;
  status: ResidenceUnitStatus;
}

export interface ResidenceFloor {
  level: number;
  label: string;
  units: ResidenceUnit[];
}

export interface Residence {
  id: string;
  name: string;
  city: string;
  summary: string;
  accent: ResidenceAccent;
  /** Du dernier niveau vers le rez-de-chaussée, comme on regarde un immeuble. */
  floors: ResidenceFloor[];
}

interface ResidenceBlueprint {
  id: string;
  name: string;
  city: string;
  summary: string;
  accent: ResidenceAccent;
  /** Un tableau par niveau, du rez-de-chaussée vers le haut. */
  levels: ResidenceUnitStatus[][];
}

type NonEmpty<T> = [T, ...T[]];

const UNIT_LETTERS = "ABCDEFGH";

function buildFloor(level: number, statuses: ResidenceUnitStatus[]): ResidenceFloor {
  return {
    level,
    label: floorLabel(level),
    units: statuses.map((status, index) => ({
      reference: `${level}${UNIT_LETTERS[index] ?? index + 1}`,
      status,
    })),
  };
}

function createResidence({ levels, ...identity }: ResidenceBlueprint): Residence {
  return {
    ...identity,
    floors: levels.map((statuses, level) => buildFloor(level, statuses)).reverse(),
  };
}

function createResidences(blueprints: NonEmpty<ResidenceBlueprint>): NonEmpty<Residence> {
  const [first, ...rest] = blueprints;
  return [createResidence(first), ...rest.map(createResidence)];
}

export const showcaseResidences = createResidences([
  {
    id: "yasmine",
    name: "Résidence Yasmine",
    city: "La Marsa",
    summary:
      "Quatre niveaux, seize lots et un seul historique. Chaque étage garde ses contrats, ses échéances et ses interventions.",
    accent: "brand",
    levels: [
      ["occupied", "occupied", "available", "occupied"],
      ["occupied", "occupied", "occupied", "occupied"],
      ["occupied", "available", "occupied", "occupied"],
      ["available", "occupied", "occupied", "available"],
    ],
  },
  {
    id: "carthage",
    name: "Les Jardins de Carthage",
    city: "Tunis",
    summary:
      "Un immeuble récent où la disponibilité se lit d'un coup d'œil, avant même d'ouvrir une fiche.",
    accent: "mint",
    levels: [
      ["occupied", "occupied", "occupied"],
      ["occupied", "available", "occupied"],
      ["occupied", "occupied", "occupied"],
      ["occupied", "occupied", "available"],
      ["available", "occupied", "occupied"],
    ],
  },
  {
    id: "el-manar",
    name: "Résidence El Manar",
    city: "Tunis",
    summary:
      "Trois niveaux en gestion partagée. Les demandes des locataires remontent avec leur priorité et leur délai.",
    accent: "amber",
    levels: [
      ["occupied", "occupied", "occupied", "available", "occupied"],
      ["occupied", "available", "occupied", "occupied", "occupied"],
      ["occupied", "occupied", "occupied", "occupied", "available"],
    ],
  },
  {
    id: "sidi-bou",
    name: "Dar Sidi Bou",
    city: "Sidi Bou Saïd",
    summary:
      "Une petite copropriété de caractère. Peu de lots, mais les mêmes exigences de traçabilité.",
    accent: "blue",
    levels: [
      ["occupied", "available"],
      ["occupied", "occupied"],
      ["occupied", "occupied"],
    ],
  },
]);

export function countUnits(residence: Residence): number {
  return residence.floors.reduce((total, floor) => total + floor.units.length, 0);
}

export function countOccupiedUnits(residence: Residence): number {
  return residence.floors.reduce(
    (total, floor) => total + floor.units.filter((unit) => unit.status === "occupied").length,
    0,
  );
}

export function occupancyRate(residence: Residence): number {
  const total = countUnits(residence);
  return total === 0 ? 0 : Math.round((countOccupiedUnits(residence) / total) * 100);
}
