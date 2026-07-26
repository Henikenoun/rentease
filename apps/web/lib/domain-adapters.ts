import type { ApiClaim, ApiLease, ApiPayment, ApiProperty } from "@/types/api";
import type { Claim, Lease, Payment, Property } from "@/types/domain";

const propertyStatus: Record<ApiProperty["status"], Property["status"]> = {
  AVAILABLE: "disponible",
  OCCUPIED: "occupé",
  MAINTENANCE: "maintenance",
  ARCHIVED: "archivé",
};

const leaseStatus: Record<ApiLease["status"], Lease["status"]> = {
  DRAFT: "brouillon",
  ACTIVE: "actif",
  NOTICE: "à renouveler",
  ENDED: "terminé",
  CANCELLED: "annulé",
  ARCHIVED: "archivé",
};

const claimPriority: Record<ApiClaim["priority"], Claim["priority"]> = {
  LOW: "basse",
  MEDIUM: "moyenne",
  HIGH: "haute",
  EMERGENCY: "urgente",
};

const claimStatus: Record<ApiClaim["status"], Claim["status"]> = {
  OPEN: "nouvelle",
  IN_PROGRESS: "en cours",
  WAITING_TENANT: "en attente",
  RESOLVED: "résolue",
  CLOSED: "fermée",
};

const accents = ["sage", "coral", "amber", "blue"] as const;

function stableAccent(id: string): (typeof accents)[number] {
  const total = [...id].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return accents[total % accents.length] ?? "sage";
}

export function propertyFromApi(value: ApiProperty): Property {
  return {
    id: value.id,
    name: value.name,
    address: [value.addressLine1, value.city].filter(Boolean).join(", "),
    reference: value.reference,
    rent: Number(value.monthlyRent),
    currency: value.currency,
    status: propertyStatus[value.status],
    accent: stableAccent(value.id),
  };
}

export function leaseFromApi(value: ApiLease): Lease {
  return {
    id: value.id,
    property: value.property.name,
    tenant: `${value.tenant.firstName} ${value.tenant.lastName}`,
    startDate: value.startsAt,
    endDate: value.endsAt ?? undefined,
    rent: Number(value.monthlyRent),
    deposit: Number(value.depositAmount),
    currency: value.currency,
    status: leaseStatus[value.status],
  };
}

export function paymentFromApi(value: ApiPayment): Payment {
  const status: Payment["status"] =
    value.status === "PAID"
      ? "payé"
      : value.status === "REFUNDED"
        ? "remboursé"
        : value.status === "FAILED"
          ? "échoué"
          : "en attente";

  return {
    id: value.reference ?? `PAY-${value.id.slice(0, 8).toUpperCase()}`,
    tenantId: value.lease.tenantId,
    property: value.lease.property.name,
    amount: Number(value.amount),
    currency: value.currency,
    dueDate: value.dueAt,
    paidAt: value.paidAt ?? undefined,
    status,
  };
}

export function claimFromApi(value: ApiClaim): Claim {
  return {
    id: `REC-${value.id.slice(0, 6).toUpperCase()}`,
    title: value.title,
    property: value.lease.property.name,
    tenant: `${value.tenant.firstName} ${value.tenant.lastName}`,
    createdAt: value.createdAt,
    priority: claimPriority[value.priority],
    status: claimStatus[value.status],
    category: value.aiCategory ?? value.category ?? "Autre",
  };
}
