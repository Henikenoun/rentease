import type { ApiLease } from "@/types/api";

/** Tonalité visuelle partagée par les pastilles de statut. */
export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info";

export const leaseStatusLabels: Record<ApiLease["status"], string> = {
  DRAFT: "Brouillon",
  ACTIVE: "Actif",
  NOTICE: "À renouveler",
  ENDED: "Terminé",
  CANCELLED: "Annulé",
  ARCHIVED: "Archivé",
};

export const leaseStatusTones: Record<ApiLease["status"], StatusTone> = {
  DRAFT: "neutral",
  ACTIVE: "success",
  NOTICE: "warning",
  ENDED: "neutral",
  CANCELLED: "danger",
  ARCHIVED: "neutral",
};

/** Options prêtes à peupler un filtre, dans l'ordre du cycle de vie. */
export const leaseStatusOptions = (
  Object.keys(leaseStatusLabels) as ApiLease["status"][]
).map((value) => ({ value, label: leaseStatusLabels[value] }));

const DAY_MS = 86_400_000;

/** Un bail arrivant à échéance sous ce délai est signalé comme « bientôt ». */
export const EXPIRING_SOON_DAYS = 60;

export function daysUntilEnd(lease: ApiLease): number | null {
  if (!lease.endsAt) return null;
  return Math.ceil((new Date(lease.endsAt).getTime() - Date.now()) / DAY_MS);
}

export function isExpiringSoon(lease: ApiLease): boolean {
  if (!["ACTIVE", "NOTICE"].includes(lease.status)) return false;
  const remaining = daysUntilEnd(lease);
  return remaining !== null && remaining >= 0 && remaining <= EXPIRING_SOON_DAYS;
}

/**
 * Prochaine action attendue sur le dossier. Elle se déduit du statut du bail
 * et de l'avancement de la validation documentaire, jamais d'un libellé saisi
 * dans la vue.
 */
export function nextLeaseAction(lease: ApiLease): { label: string; tone: StatusTone } {
  if (lease.status === "DRAFT") {
    return { label: "Finaliser le brouillon", tone: "warning" };
  }
  if (lease.status === "CANCELLED" || lease.status === "ARCHIVED") {
    return { label: "Aucune action", tone: "neutral" };
  }
  if (lease.status === "ENDED") {
    return { label: "Clôturer le dossier", tone: "neutral" };
  }
  if (!lease.signatureStatus) {
    return { label: "Préparer la validation", tone: "info" };
  }
  if (lease.signatureStatus !== "SIGNED") {
    return { label: "Relancer pour accusé", tone: "warning" };
  }
  if (isExpiringSoon(lease)) {
    return { label: "Préparer le renouvellement", tone: "warning" };
  }
  return { label: "Suivi courant", tone: "success" };
}
