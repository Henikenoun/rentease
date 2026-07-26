"use client";

import {
  ArrowDownToLine,
  CheckCircle2,
  Clock3,
  Eye,
  FileCheck2,
  FileText,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiResourceUrl } from "@/lib/api-client";
import {
  documentAcknowledgedAt,
  documentAcknowledgementStatus,
  acknowledgementLabels,
  documentKindLabel,
  documentStatusLabel,
  documentParticipants,
} from "@/lib/document-presenters";
import { formatDate } from "@/lib/formatters";
import type { ApiDocument } from "@/types/api";

function tone(document: ApiDocument): "neutral" | "success" | "warning" | "info" {
  const status = documentAcknowledgementStatus(document) ?? document.status;
  if (status === "SIGNED" || status === "READY") return "success";
  if (["SENT", "VIEWED", "PARTIALLY_SIGNED"].includes(status ?? "")) return "info";
  if (status === "EXPIRED" || status === "DECLINED") return "warning";
  return "neutral";
}

export function DocumentVault({
  documents,
  emptyMessage = "Les documents disponibles apparaîtront ici.",
}: {
  documents: ApiDocument[];
  emptyMessage?: string;
}) {
  const [error, setError] = useState<string | null>(null);

  const openDocument = (document: ApiDocument) => {
    setError(null);
    if (document.downloadUrl ?? document.previewUrl) {
      window.open(document.downloadUrl ?? document.previewUrl ?? "", "_blank", "noopener,noreferrer");
      return;
    }
    window.open(
      apiResourceUrl(`/documents/${document.id}/content`),
      "_blank",
      "noopener,noreferrer",
    );
  };

  if (documents.length === 0) {
    return (
      <div className="vault-empty">
        <span>
          <FileText size={24} />
        </span>
        <strong>Coffre prêt à accueillir vos documents</strong>
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <>
      <div className="document-vault">
        {documents.map((document) => {
          const acknowledgement = documentAcknowledgementStatus(document);
          const acknowledgedAt = documentAcknowledgedAt(document);
          const participants = documentParticipants(document);
          const mimeType =
            document.mimeType ??
            document.signedFile?.declaredMimeType ??
            document.sourceFile?.declaredMimeType;
          return (
          <article key={document.id}>
            <span className="document-vault__icon">
              {acknowledgement === "SIGNED" ? (
                <FileCheck2 size={21} />
              ) : (
                <FileText size={21} />
              )}
            </span>
            <div className="document-vault__identity">
              <span>
                <Badge tone={tone(document)}>{documentStatusLabel(document)}</Badge>
                <small>Version {document.version}</small>
              </span>
              <strong>{document.title}</strong>
              <small>
                {documentKindLabel(document.kind)} · ajouté le {formatDate(document.createdAt)}
              </small>
            </div>
            <div className="document-vault__proof">
              {acknowledgement === "SIGNED" ? (
                <>
                  <CheckCircle2 size={16} />
                  <span>
                    <strong>Accusé reçu</strong>
                    <small>
                      {acknowledgedAt ? formatDate(acknowledgedAt) : "preuve disponible"}
                    </small>
                  </span>
                </>
              ) : acknowledgement ? (
                <>
                  <Clock3 size={16} />
                  <span>
                    <strong>{acknowledgementLabels[acknowledgement]}</strong>
                    <small>
                      {participants.length
                        ? `${participants.filter((signer) => signer.status === "SIGNED").length}/${participants.length} validation(s)`
                        : "suivi en cours"}
                    </small>
                  </span>
                </>
              ) : (
                <span>
                  <strong>Document interne</strong>
                  <small>accessible selon vos droits</small>
                </span>
              )}
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => openDocument(document)}
              icon={
                mimeType === "application/pdf" ? (
                  <Eye size={15} />
                ) : (
                  <ArrowDownToLine size={15} />
                )
              }
            >
              Ouvrir
            </Button>
          </article>
          );
        })}
      </div>
      {error && (
        <p className="form-alert" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
