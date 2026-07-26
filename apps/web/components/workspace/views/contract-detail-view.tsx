"use client";

import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileCheck2,
  FileText,
  History,
  LoaderCircle,
  Send,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ContractPreview } from "@/components/documents/contract-preview";
import { DocumentVault } from "@/components/documents/document-vault";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceState } from "@/components/workspace/resource-state";
import { StatusBadge } from "@/components/workspace/status-badge";
import { useApiResource } from "@/hooks/use-api-resource";
import { apiRequest } from "@/lib/api-client";
import {
  acknowledgementLabels,
  documentAcknowledgementStatus,
  documentParticipants,
  documentStatusLabel,
} from "@/lib/document-presenters";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { useAuth } from "@/providers/auth-provider";
import type { ApiDocument, ApiLease, PaginatedResponse } from "@/types/api";

type ContractTab = "summary" | "document" | "validation" | "history";

const leaseLabels: Record<ApiLease["status"], string> = {
  DRAFT: "brouillon",
  ACTIVE: "actif",
  NOTICE: "à renouveler",
  ENDED: "terminé",
  CANCELLED: "annulé",
  ARCHIVED: "archivé",
};

function normalizeDocuments(
  value: PaginatedResponse<ApiDocument> | ApiDocument[] | null,
): ApiDocument[] {
  if (!value) return [];
  return Array.isArray(value) ? value : value.data;
}

export function ContractDetailView({ leaseId }: { leaseId: string }) {
  const { user } = useAuth();
  const isManager = user?.role !== "TENANT";
  const leaseResource = useApiResource<ApiLease>(`/leases/${leaseId}`);
  const documentsResource = useApiResource<PaginatedResponse<ApiDocument> | ApiDocument[]>(
    `/leases/${leaseId}/documents`,
  );
  const [tab, setTab] = useState<ContractTab>("summary");
  const [pending, setPending] = useState<
    "generate" | "send" | "acknowledge" | null
  >(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [acknowledgementConfirmed, setAcknowledgementConfirmed] = useState(false);

  if (leaseResource.status !== "success" || !leaseResource.data) {
    return (
      <div className="workspace-view">
        <Link className="back-link" href="/espace/contrats">
          <ArrowLeft size={16} /> Retour aux contrats
        </Link>
        <ResourceState
          status={leaseResource.status}
          error={leaseResource.error}
          onRetry={leaseResource.reload}
          label="ce contrat"
        />
      </div>
    );
  }

  const lease = leaseResource.data;
  const documents = [
    ...(lease.documents ?? []),
    ...normalizeDocuments(documentsResource.data),
  ].filter(
    (document, index, all) =>
      all.findIndex((candidate) => candidate.id === document.id) === index,
  );
  const primaryDocument =
    documents.find((document) =>
      ["LEASE", "LEASE_CONTRACT"].includes(document.kind),
    ) ?? documents[0];
  const acknowledgement =
    (primaryDocument ? documentAcknowledgementStatus(primaryDocument) : null) ??
    lease.signatureStatus ??
    null;
  const participants = primaryDocument ? documentParticipants(primaryDocument) : [];
  const activeAcknowledgementRequest = primaryDocument?.signatureRequests?.find(
    (request) => ["PENDING", "IN_PROGRESS"].includes(request.status),
  );
  const currentPendingParticipant =
    activeAcknowledgementRequest?.participants.find(
      (participant) =>
        participant.userId === user?.id && participant.status === "PENDING",
    );

  const run = async (action: "generate" | "send" | "acknowledge") => {
    setPending(action);
    setNotice(null);
    try {
      if (action === "generate") {
        await apiRequest(`/leases/${lease.id}/documents/generate`, {
          method: "POST",
          body: {
            kind: "LEASE_CONTRACT",
            title: "Contrat locatif",
          },
        });
        setNotice("Le PDF est en préparation. Il apparaîtra dans le coffre dès qu’il sera prêt.");
      } else if (primaryDocument) {
        if (action === "send") {
          await apiRequest(`/documents/${primaryDocument.id}/signature-requests`, {
            method: "POST",
            body: {},
          });
          setNotice("Le document a été envoyé pour validation.");
        } else {
          await apiRequest(`/documents/${primaryDocument.id}/acknowledgements`, {
            method: "POST",
            body: { accepted: true },
          });
          setAcknowledgementConfirmed(false);
          setNotice("Votre accusé de réception a été enregistré avec sa preuve.");
        }
      }
      documentsResource.reload();
      leaseResource.reload();
    } catch (caught) {
      setNotice(
        caught instanceof Error
          ? caught.message
          : "Cette action n’a pas pu être enregistrée.",
      );
    } finally {
      setPending(null);
    }
  };

  const history = documents
    .flatMap((document) => [
      {
        id: `${document.id}-created`,
        label: `Version ${document.version} préparée`,
        detail: document.title,
        date: document.createdAt,
      },
      ...(document.signedAt
        ? [
            {
              id: `${document.id}-acknowledged`,
              label: "Accusé de réception enregistré",
              detail: "La preuve est conservée avec cette version.",
              date: document.signedAt,
            },
          ]
        : []),
    ])
    .sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime());

  return (
    <div className="workspace-view">
      <Link className="back-link" href="/espace/contrats">
        <ArrowLeft size={16} /> Retour aux contrats
      </Link>
      <PageHeader
        eyebrow={`Contrat ${lease.id.slice(0, 8).toUpperCase()}`}
        title={lease.property.name}
        description={`${lease.tenant.firstName} ${lease.tenant.lastName} · ${formatDate(lease.startsAt)}${lease.endsAt ? ` au ${formatDate(lease.endsAt)}` : ""}`}
        actions={
          isManager && !primaryDocument ? (
            <Button
              disabled={pending !== null}
              onClick={() => void run("generate")}
              icon={
                pending === "generate" ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <FileText size={16} />
                )
              }
            >
              Préparer le PDF
            </Button>
          ) : undefined
        }
      />

      <div className="contract-detail-header">
        <Panel className="contract-detail-header__summary" elevated>
          <div>
            <StatusBadge status={leaseLabels[lease.status]} />
            <Badge tone={acknowledgement === "SIGNED" ? "success" : acknowledgement ? "info" : "neutral"}>
              {acknowledgement
                ? acknowledgementLabels[acknowledgement]
                : "Validation à préparer"}
            </Badge>
          </div>
          <dl>
            <div>
              <dt>Loyer mensuel</dt>
              <dd>{formatCurrency(Number(lease.monthlyRent), lease.currency)}</dd>
            </div>
            <div>
              <dt>Dépôt de garantie</dt>
              <dd>{formatCurrency(Number(lease.depositAmount), lease.currency)}</dd>
            </div>
            <div>
              <dt>Début</dt>
              <dd>{formatDate(lease.startsAt)}</dd>
            </div>
            <div>
              <dt>Fin</dt>
              <dd>{lease.endsAt ? formatDate(lease.endsAt) : "Non renseignée"}</dd>
            </div>
          </dl>
        </Panel>
        <Panel className="contract-proof-card">
          <span>
            <ShieldCheck size={22} />
          </span>
          <div>
            <small>Preuve du dossier</small>
            <strong>
              {acknowledgement === "SIGNED"
                ? "Accusé de réception disponible"
                : acknowledgement
                  ? acknowledgementLabels[acknowledgement]
                  : "Aucun envoi effectué"}
            </strong>
            <p>
              Chaque consultation et validation est datée dans l’historique de la version.
            </p>
          </div>
        </Panel>
      </div>

      <ContextualGuide title="Chaque version reste identifiable">
        Une fois envoyée pour validation, la version du PDF reste inchangée. Toute correction
        crée une nouvelle version et un nouvel historique.
      </ContextualGuide>

      <nav className="detail-tabs" aria-label="Sections du contrat">
        {[
          { id: "summary" as const, label: "Résumé" },
          { id: "document" as const, label: `Documents (${documents.length})` },
          { id: "validation" as const, label: "Validation" },
          { id: "history" as const, label: "Historique" },
        ].map((item) => (
          <button
            type="button"
            key={item.id}
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === "summary" && (
        <div className="contract-summary-layout">
          <ContractPreview lease={lease} />
          <Panel>
            <div className="panel-heading">
              <div>
                <span>Parties</span>
                <h2>Personnes et logement</h2>
              </div>
              <UserRoundCheck size={20} className="panel-heading__icon" />
            </div>
            <dl className="detail-list">
              <div>
                <dt>Locataire</dt>
                <dd>
                  {lease.tenant.firstName} {lease.tenant.lastName}
                </dd>
              </div>
              <div>
                <dt>Adresse e-mail</dt>
                <dd>{lease.tenant.email}</dd>
              </div>
              <div>
                <dt>Logement</dt>
                <dd>{lease.property.name}</dd>
              </div>
              <div>
                <dt>Référence</dt>
                <dd>{lease.property.reference}</dd>
              </div>
            </dl>
            <Link className="button button--secondary" href={`/espace/biens/${lease.property.id}`}>
              Ouvrir le logement
            </Link>
          </Panel>
        </div>
      )}

      {tab === "document" && (
        <Panel>
          <div className="panel-heading">
            <div>
              <span>Coffre du contrat</span>
              <h2>Documents et versions</h2>
            </div>
            {isManager && (
              <Button
                variant="secondary"
                size="sm"
                disabled={pending !== null}
                onClick={() => void run("generate")}
                icon={<FileText size={15} />}
              >
                Préparer une nouvelle version
              </Button>
            )}
          </div>
          <DocumentVault
            documents={documents}
            emptyMessage="Préparez le PDF personnalisé pour commencer le parcours de validation."
          />
        </Panel>
      )}

      {tab === "validation" && (
        <Panel className="acknowledgement-panel">
          <div className="panel-heading">
            <div>
              <span>Accusé de réception électronique</span>
              <h2>Suivi des validations</h2>
            </div>
            <FileCheck2 size={20} className="panel-heading__icon" />
          </div>
          {!primaryDocument ? (
            <div className="vault-empty">
              <FileText size={23} />
              <strong>Préparez d’abord le PDF</strong>
              <p>La validation s’applique toujours à une version précise du document.</p>
            </div>
          ) : (
            <>
              <div className="acknowledgement-state">
                <span>
                  {acknowledgement === "SIGNED" ? (
                    <CheckCircle2 size={24} />
                  ) : (
                    <Clock3 size={24} />
                  )}
                </span>
                <div>
                  <Badge tone={acknowledgement === "SIGNED" ? "success" : "info"}>
                    {documentStatusLabel(primaryDocument)}
                  </Badge>
                  <h3>{primaryDocument.title}</h3>
                  <p>
                    Version {primaryDocument.version} · créée le{" "}
                    {formatDate(primaryDocument.createdAt)}
                  </p>
                </div>
              </div>
              {participants.length ? (
                <div className="acknowledgement-signers">
                  {participants.map((signer) => (
                    <article key={signer.id}>
                      <span>
                        <UserRoundCheck size={17} />
                      </span>
                      <div>
                        <strong>{signer.name}</strong>
                        <small>{signer.email ?? "Participant du dossier"}</small>
                      </div>
                      <Badge tone={signer.status === "SIGNED" ? "success" : "neutral"}>
                        {acknowledgementLabels[signer.status]}
                      </Badge>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="form-hint">
                  Les destinataires apparaîtront après l’envoi pour validation.
                </p>
              )}
              {isManager && !activeAcknowledgementRequest && acknowledgement !== "SIGNED" && (
                <Button
                  disabled={pending !== null}
                  onClick={() => void run("send")}
                  icon={
                    pending === "send" ? (
                      <LoaderCircle className="spin" size={16} />
                    ) : (
                      <Send size={16} />
                    )
                  }
                >
                  Envoyer pour validation
                </Button>
              )}
              {currentPendingParticipant && (
                <div className="acknowledgement-confirmation">
                  <label className="assistant-consent">
                    <input
                      type="checkbox"
                      checked={acknowledgementConfirmed}
                      onChange={(event) =>
                        setAcknowledgementConfirmed(event.target.checked)
                      }
                    />
                    <span>
                      <CheckCircle2 size={14} />
                    </span>
                    Je confirme avoir consulté cette version du document.
                  </label>
                  <Button
                    disabled={!acknowledgementConfirmed || pending !== null}
                    onClick={() => void run("acknowledge")}
                    icon={
                      pending === "acknowledge" ? (
                        <LoaderCircle className="spin" size={16} />
                      ) : (
                        <FileCheck2 size={16} />
                      )
                    }
                  >
                    Accuser réception
                  </Button>
                  <p className="form-hint">
                    Cette confirmation enregistre un accusé de réception horodaté
                    pour cette version précise.
                  </p>
                </div>
              )}
            </>
          )}
          {notice && (
            <p className="inline-notice" role="status">
              {notice}
            </p>
          )}
        </Panel>
      )}

      {tab === "history" && (
        <Panel>
          <div className="panel-heading">
            <div>
              <span>Preuve & activité</span>
              <h2>Historique des versions</h2>
            </div>
            <History size={20} className="panel-heading__icon" />
          </div>
          {history.length > 0 ? (
            <div className="document-history">
              {history.map((event) => (
                <article key={event.id}>
                  <span>
                    <CalendarDays size={16} />
                  </span>
                  <div>
                    <strong>{event.label}</strong>
                    <p>{event.detail}</p>
                  </div>
                  <time dateTime={event.date}>{formatDate(event.date)}</time>
                </article>
              ))}
            </div>
          ) : (
            <p className="chart-empty">La première version ouvrira l’historique du dossier.</p>
          )}
        </Panel>
      )}
    </div>
  );
}
