import { propertyCover } from "@/lib/property-media";
import type { ApiMedia, ApiProperty } from "@/types/api";

export interface PropertyBuildingGroup {
  id: string;
  reference: string;
  name: string;
  address: string;
  city: string;
  floors: number[];
  properties: ApiProperty[];
  occupied: number;
  available: number;
  maintenance: number;
  monthlyPotential: number;
  currency: string;
  coverMedia: ApiMedia | null;
  source?: NonNullable<ApiProperty["building"]>;
}

function fallbackAddress(property: ApiProperty): string {
  return [property.addressLine1, property.addressLine2, property.city]
    .filter(Boolean)
    .join(", ");
}

function addressGroupKey(property: ApiProperty): string {
  const normalized = `${property.addressLine1}-${property.city}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `address-${normalized || property.id}`;
}

export function groupPropertiesByBuilding(
  properties: ApiProperty[],
): PropertyBuildingGroup[] {
  const grouped = new Map<string, PropertyBuildingGroup>();

  for (const property of properties) {
    const building = property.building ?? null;
    const key = building?.id ?? property.buildingId ?? addressGroupKey(property);
    const existing = grouped.get(key);
    const floor = property.floor ?? 0;

    if (existing) {
      existing.properties.push(property);
      if (!existing.floors.includes(floor)) existing.floors.push(floor);
      existing.occupied += property.status === "OCCUPIED" ? 1 : 0;
      existing.available += property.status === "AVAILABLE" ? 1 : 0;
      existing.maintenance += property.status === "MAINTENANCE" ? 1 : 0;
      existing.monthlyPotential += Number(property.monthlyRent) || 0;
      existing.coverMedia ??= propertyCover(property);
      continue;
    }

    grouped.set(key, {
      id: key,
      reference: building?.reference ?? property.reference,
      name: building?.name ?? property.name,
      address: building
        ? [building.addressLine1, building.city].filter(Boolean).join(", ")
        : fallbackAddress(property),
      city: building?.city ?? property.city,
      floors: [floor],
      properties: [property],
      occupied: property.status === "OCCUPIED" ? 1 : 0,
      available: property.status === "AVAILABLE" ? 1 : 0,
      maintenance: property.status === "MAINTENANCE" ? 1 : 0,
      monthlyPotential: Number(property.monthlyRent) || 0,
      currency: property.currency,
      coverMedia: propertyCover(property),
      source: building ?? undefined,
    });
  }

  return [...grouped.values()]
    .map((group) => ({
      ...group,
      floors: group.floors.sort((left, right) => right - left),
      properties: group.properties.sort(
        (left, right) =>
          (right.floor ?? 0) - (left.floor ?? 0) ||
          (left.unitNumber ?? left.name).localeCompare(right.unitNumber ?? right.name, "fr"),
      ),
    }))
    .sort((left, right) => left.name.localeCompare(right.name, "fr"));
}

export function floorLabel(floor: number): string {
  if (floor === 0) return "Rez-de-chaussée";
  if (floor === 1) return "1er étage";
  return `${floor}e étage`;
}
