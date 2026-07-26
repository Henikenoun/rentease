import { Badge } from "@/components/ui/badge";

const toneByStatus: Record<
  string,
  "neutral" | "success" | "warning" | "danger" | "ai" | "info"
> = {
  occupé: "success",
  disponible: "info",
  maintenance: "warning",
  archivé: "neutral",
  actif: "success",
  "à renouveler": "warning",
  brouillon: "neutral",
  terminé: "neutral",
  annulé: "danger",
  payé: "success",
  "en attente": "warning",
  "en retard": "danger",
  échoué: "danger",
  remboursé: "info",
  nouvelle: "ai",
  "en cours": "warning",
  résolue: "success",
  fermée: "neutral",
  basse: "neutral",
  moyenne: "warning",
  haute: "danger",
  urgente: "danger",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={toneByStatus[status] ?? "neutral"}>{status}</Badge>;
}
