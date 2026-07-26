"use client";

import { FileCheck2, FileClock, FolderLock, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { DocumentVault } from "@/components/documents/document-vault";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { Panel } from "@/components/ui/panel";
import { MetricCard } from "@/components/workspace/metric-card";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceState } from "@/components/workspace/resource-state";
import { useApiResource } from "@/hooks/use-api-resource";
import { useAuth } from "@/providers/auth-provider";
import type { ApiDocument, ApiLease, PaginatedResponse } from "@/types/api";

function normalizeDocuments(
  value: PaginatedResponse<ApiDocument> | ApiDocument[] | null,
): ApiDocument[] {
  if (!value) return [];
  return Array.isArray(value) ? value : value.data;
}

export function DocumentsView() {
  const { user } = useAuth();
  const isTenant = user?.role === "TENANT";
  const [search, setSearch] = useState("");
  const documentsResource = useApiResource<PaginatedResponse<ApiDocument> | ApiDocument[]>(
    "/documents?limit=100",
  );
  const leasesResource = useApiResource<PaginatedResponse<ApiLease>>("/leases?limit=100");

  const documents = useMemo(() => {
    const direct = normalizeDocuments(documentsResource.data);
    const embedded = (leasesResource.data?.data ?? []).flatMap(
      (lease) => lease.documents ?? [],
    );
    return [...direct, ...embedded].filter(
      (document, index, all) =>
        all.findIndex((candidate) => candidate.id === document.id) === index,
    );
  }, [documentsResource.data, leasesResource.data]);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("fr");
    return term
      ? documents.filter((document) =>
          `${document.title} ${document.kind}`.toLocaleLowerCase("fr").includes(term),
        )
      : documents;
  }, [documents, search]);

  if (
    documentsResource.status === "loading" &&
    leasesResource.status !== "success"
  ) {
    return (
      <div className="workspace-view">
        <PageHeader
          eyebrow="Documents"
          title={isTenant ? "Mon coffre" : "Coffre documentaire"}
          description="Ouverture de vos documents."
        />
        <ResourceState
          status="loading"
          error={null}
          onRetry={() => {
            documentsResource.reload();
            leasesResource.reload();
          }}
          label="vos documents"
        />
      </div>
    );
  }

  const acknowledged = documents.filter(
    (document) => document.signatureStatus === "SIGNED",
  ).length;
  const pending = documents.filter((document) =>
    ["SENT", "VIEWED", "PARTIALLY_SIGNED"].includes(document.signatureStatus ?? ""),
  ).length;
  const versions = documents.reduce((total, document) => total + document.version, 0);

  return (
    <div className="workspace-view">
      <PageHeader
        eyebrow="Documents"
        title={isTenant ? "Vos documents, toujours disponibles." : "Un coffre clair et versionné."}
        description={
          isTenant
            ? "Contrats, quittances et justificatifs réunis dans votre espace."
            : `${documents.length} document${documents.length > 1 ? "s" : ""} · ${pending} validation${pending > 1 ? "s" : ""} en cours.`
        }
      />

      <ContextualGuide title="Chaque document garde son histoire">
        Les versions, consultations et accusés de réception sont rattachés au bon contrat et
        restent consultables selon votre rôle.
      </ContextualGuide>

      {!isTenant && documents.length > 0 && (
        <div className="document-kpis">
          <MetricCard
            label="Documents"
            value={String(documents.length)}
            trend={`${versions} version${versions > 1 ? "s" : ""}`}
            trendDirection="neutral"
            detail="dans le coffre"
            icon={<FolderLock size={19} />}
          />
          <MetricCard
            label="Validations en cours"
            value={String(pending)}
            trend="accusés attendus"
            trendDirection="neutral"
            detail="à suivre"
            icon={<FileClock size={19} />}
            tone="amber"
          />
          <MetricCard
            label="Accusés reçus"
            value={String(acknowledged)}
            trend="preuves conservées"
            trendDirection="neutral"
            detail="versions terminées"
            icon={<FileCheck2 size={19} />}
            tone="blue"
          />
        </div>
      )}

      <Panel className="document-vault-panel">
        <div className="collection-panel__toolbar">
          <div>
            <strong>
              {documents.length} document{documents.length > 1 ? "s" : ""}
            </strong>
          </div>
          <label className="collection-search collection-search--compact">
            <Search size={16} />
            <span className="sr-only">Rechercher un document</span>
            <input
              type="search"
              value={search}
              placeholder="Titre ou type de document…"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>
        <DocumentVault
          documents={filtered}
          emptyMessage={
            isTenant
              ? "Vos documents seront publiés ici par votre gestionnaire."
              : "Préparez un contrat pour créer la première version PDF."
          }
        />
      </Panel>
    </div>
  );
}
