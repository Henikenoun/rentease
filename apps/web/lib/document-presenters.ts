import type { ApiDocument, ApiSignatureStatus } from "@/types/api";

export const acknowledgementLabels: Record<ApiSignatureStatus, string> = {
  NOT_STARTED: "À préparer",
  DRAFT: "Brouillon",
  PENDING: "Envoyé pour validation",
  IN_PROGRESS: "Validations en cours",
  COMPLETED: "Accusé reçu",
  SENT: "Envoyé pour validation",
  VIEWED: "Consulté",
  PARTIALLY_SIGNED: "Validations en cours",
  SIGNED: "Accusé reçu",
  DECLINED: "Refusé",
  EXPIRED: "Délai dépassé",
  VOIDED: "Annulé",
  CANCELLED: "Annulé",
  FAILED: "À reprendre",
};

export function documentKindLabel(kind: ApiDocument["kind"]): string {
  const labels: Record<string, string> = {
    LEASE: "Contrat de location",
    LEASE_CONTRACT: "Contrat de location",
    RECEIPT: "Quittance",
    INVENTORY: "État des lieux",
    CERTIFICATE: "Attestation",
    INVOICE: "Facture",
    OTHER: "Document",
  };
  return labels[kind] ?? "Document";
}

export function documentAcknowledgementStatus(
  document: ApiDocument,
): ApiSignatureStatus | null {
  if (document.signatureStatus) {
    if (document.signatureStatus === "PENDING") return "SENT";
    if (document.signatureStatus === "IN_PROGRESS") return "PARTIALLY_SIGNED";
    if (document.signatureStatus === "COMPLETED") return "SIGNED";
    if (["CANCELLED", "FAILED"].includes(document.signatureStatus)) return "VOIDED";
    return document.signatureStatus;
  }

  const request = document.signatureRequests?.[0];
  if (!request) return document.status === "SIGNED" ? "SIGNED" : null;
  if (request.status === "PENDING") return "SENT";
  if (request.status === "IN_PROGRESS") return "PARTIALLY_SIGNED";
  if (request.status === "COMPLETED") return "SIGNED";
  if (request.status === "DECLINED") return "DECLINED";
  if (request.status === "EXPIRED") return "EXPIRED";
  return "VOIDED";
}

export function documentAcknowledgedAt(document: ApiDocument): string | null {
  if (document.signedAt) return document.signedAt;
  return document.signatureRequests?.[0]?.completedAt ?? null;
}

export function documentParticipants(document: ApiDocument) {
  if (document.signers?.length) return document.signers;
  return (
    document.signatureRequests?.[0]?.participants.map((participant) => ({
      id: participant.id,
      name: participant.role === "TENANT" ? "Locataire" : "Gestionnaire",
      email: undefined,
      status: participant.status as ApiSignatureStatus,
      signedAt: participant.signedAt,
    })) ?? []
  );
}

export function documentStatusLabel(document: ApiDocument): string {
  const acknowledgement = documentAcknowledgementStatus(document);
  if (acknowledgement) return acknowledgementLabels[acknowledgement];
  if (document.status === "SIGNED") return "Accusé reçu";
  if (document.status === "SENT") return "Envoyé pour validation";
  if (document.status === "READY") return "Prêt";
  if (document.status === "ARCHIVED") return "Archivé";
  return "Brouillon";
}
