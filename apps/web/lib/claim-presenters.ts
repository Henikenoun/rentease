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
