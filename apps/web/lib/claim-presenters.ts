import type { StatusTone } from "@/lib/lease-presenters";
import type { ApiClaim } from "@/types/api";

export const claimStatusLabels: Record<ApiClaim["status"], string> = {
  OPEN: "Nouvelle",
  IN_PROGRESS: "En cours",
  WAITING_TENANT: "En attente du locataire",
  RESOLVED: "Résolue",
  CLOSED: "Fermée",
};

export const claimPriorityLabels: Record<ApiClaim["priority"], string> = {
  LOW: "Basse",
  MEDIUM: "Moyenne",
  HIGH: "Haute",
  EMERGENCY: "Urgente",
};

export const claimStatusTones: Record<ApiClaim["status"], StatusTone> = {
  OPEN: "info",
  IN_PROGRESS: "warning",
  WAITING_TENANT: "neutral",
  RESOLVED: "success",
  CLOSED: "neutral",
};

export const claimPriorityTones: Record<ApiClaim["priority"], StatusTone> = {
  LOW: "neutral",
  MEDIUM: "info",
  HIGH: "warning",
  EMERGENCY: "danger",
};

/** Rang d'urgence décroissant : sert de clé de tri par défaut. */
export const claimPriorityRank: Record<ApiClaim["priority"], number> = {
  EMERGENCY: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

export const claimStatusOptions = (
  Object.keys(claimStatusLabels) as ApiClaim["status"][]
).map((value) => ({ value, label: claimStatusLabels[value] }));

export const claimPriorityOptions = (
  Object.keys(claimPriorityLabels) as ApiClaim["priority"][]
).map((value) => ({ value, label: claimPriorityLabels[value] }));

export function isClaimClosed(claim: ApiClaim): boolean {
  return claim.status === "RESOLVED" || claim.status === "CLOSED";
}

export function isClaimOverdue(claim: ApiClaim): boolean {
  return !isClaimClosed(claim) && claimDueAt(claim).getTime() < Date.now();
}

/**
 * Action attendue, exprimée par un verbe explicite plutôt que par une flèche :
 * le gestionnaire doit savoir ce que le clic va faire.
 */
export function nextClaimAction(claim: ApiClaim): string {
  if (isClaimClosed(claim)) return "Consulter";
  if (!claim.assignedTo && !claim.assignee) return "Assigner";
  if (!claim.scheduledAt) return "Planifier";
  return "Clôturer";
}

export function claimSlaHours(priority: ApiClaim["priority"]): number {
  return priority === "EMERGENCY"
    ? 2
    : priority === "HIGH"
      ? 24
      : priority === "MEDIUM"
        ? 72
        : 120;
}

export function claimDueAt(claim: ApiClaim): Date {
  if (claim.resolutionDueAt) return new Date(claim.resolutionDueAt);
  if (claim.dueAt) return new Date(claim.dueAt);
  return new Date(new Date(claim.createdAt).getTime() + claimSlaHours(claim.priority) * 3_600_000);
}

export function remainingSlaLabel(claim: ApiClaim): {
  label: string;
  state: "safe" | "warning" | "late" | "done";
} {
  if (["RESOLVED", "CLOSED"].includes(claim.status)) {
    return { label: "Traitement terminé", state: "done" };
  }
  const remainingMs = claimDueAt(claim).getTime() - Date.now();
  const remainingHours = Math.ceil(remainingMs / 3_600_000);
  if (remainingHours < 0) {
    return {
      label: `${Math.abs(remainingHours)} h de dépassement`,
      state: "late",
    };
  }
  if (remainingHours <= 6) {
    return { label: `${remainingHours} h restantes`, state: "warning" };
  }
  const days = Math.floor(remainingHours / 24);
  return {
    label: days >= 1 ? `${days} j restants` : `${remainingHours} h restantes`,
    state: "safe",
  };
}
