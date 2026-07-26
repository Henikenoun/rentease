"use client";

import { AlertTriangle, CheckCircle2, CircleDollarSign, ReceiptText, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useApiResource } from "@/hooks/use-api-resource";
import { paymentFromApi } from "@/lib/domain-adapters";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { useAuth } from "@/providers/auth-provider";
import { ContextualGuide } from "@/components/guidance/contextual-guide";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { MetricCard } from "@/components/workspace/metric-card";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceEmpty, ResourceState } from "@/components/workspace/resource-state";
import { StatusBadge } from "@/components/workspace/status-badge";
import type { ApiPayment, PaginatedResponse } from "@/types/api";

function daysUntil(value: string): number {
  const due = new Date(value);
  const today = new Date();
  const startOfToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.ceil((due.getTime() - startOfToday) / 86_400_000);
}

export function PaymentsView() {
  const { user } = useAuth();
  const isTenant = user?.role === "TENANT";
  const [search, setSearch] = useState("");
  const resource = useApiResource<PaginatedResponse<ApiPayment>>("/payments?limit=100");

  const allPayments = useMemo(
    () => resource.data?.data.map(paymentFromApi) ?? [],
    [resource.data],
  );
  const listedPayments = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("fr");
    if (!normalizedSearch) return allPayments;
    return allPayments.filter((payment) =>
      [payment.id, payment.property, payment.tenantId]
        .filter(Boolean)
        .some((value) => value?.toLocaleLowerCase("fr").includes(normalizedSearch)),
    );
  }, [allPayments, search]);

  if (resource.status !== "success" || !resource.data) {
    return (
      <div className="workspace-view">
        <PageHeader
          eyebrow="Trésorerie"
          title={isTenant ? "Mes paiements" : "Paiements & encaissements"}
          description="Ouverture des échéances et encaissements."
        />
        <ResourceState
          status={resource.status}
          error={resource.error}
          onRetry={resource.reload}
          label="vos paiements"
        />
      </div>
    );
  }

  if (isTenant) {
    const nextPendingPayment = allPayments
      .filter((payment) => payment.status === "en attente")
      .sort((left, right) => left.dueDate.localeCompare(right.dueDate))[0];
    const paidPayments = allPayments.filter((payment) => payment.status === "payé");
    const remainingDays = nextPendingPayment ? daysUntil(nextPendingPayment.dueDate) : null;

    return (
      <div className="workspace-view">
        <PageHeader
          eyebrow="Mes paiements"
          title="Vos échéances et paiements."
          description="Les opérations enregistrées pour vos contrats."
        />
        <ContextualGuide
          title="Chaque montant reste relié au contrat"
          action={{ label: "Voir mes documents", href: "/espace/documents" }}
        >
          Consultez l’échéance, la date de règlement et les justificatifs depuis le même espace.
        </ContextualGuide>
        {allPayments.length === 0 ? (
          <ResourceEmpty
            title="Aucun paiement enregistré"
            description="Vos prochaines échéances et opérations apparaîtront ici."
          />
        ) : (
          <>
            <Panel className="next-payment-card" elevated>
              {nextPendingPayment ? (
                <>
                  <div>
                    <Badge tone={remainingDays !== null && remainingDays < 0 ? "warning" : "info"}>
                      <CircleDollarSign size={13} /> Paiement en attente
                    </Badge>
                    <span>Échéance</span>
                    <strong>
                      {formatCurrency(nextPendingPayment.amount, nextPendingPayment.currency)}
                    </strong>
                    <p>À régler avant le {formatDate(nextPendingPayment.dueDate)}</p>
                  </div>
                  <div
                    className="payment-ring"
                    aria-label={
                      remainingDays !== null && remainingDays >= 0
                        ? `${remainingDays} jours avant l’échéance`
                        : "Échéance dépassée"
                    }
                  >
                    <svg viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="42" pathLength="100" />
                      <circle
                        className="payment-ring__progress"
                        cx="50"
                        cy="50"
                        r="42"
                        pathLength="100"
                      />
                    </svg>
                    <span>
                      <strong>{remainingDays !== null ? Math.abs(remainingDays) : "—"}</strong>
                      <small>{remainingDays !== null && remainingDays < 0 ? "j de retard" : "jours"}</small>
                    </span>
                  </div>
                </>
              ) : (
                <div>
                  <Badge tone="success">
                    <CheckCircle2 size={13} /> Aucune échéance en attente
                  </Badge>
                  <h2>Aucun paiement en attente dans les données chargées.</h2>
                </div>
              )}
            </Panel>
            <Panel className="collection-panel">
              <div className="panel-heading">
                <div>
                  <span>Historique</span>
                  <h2>Paiements confirmés</h2>
                </div>
              </div>
              {paidPayments.length === 0 ? (
                <ResourceEmpty
                  title="Aucun paiement confirmé"
                  description="Les paiements marqués comme payés apparaîtront dans cet historique."
                />
              ) : (
                <div className="receipt-list">
                  {paidPayments.map((payment) => (
                    <article key={payment.id}>
                      <span className="receipt-list__icon">
                        <ReceiptText size={18} />
                      </span>
                      <div>
                        <strong>{payment.property}</strong>
                        <small>
                          {payment.paidAt
                            ? `Payé le ${formatDate(payment.paidAt)}`
                            : "Date de paiement non renseignée"}{" "}
                          · {payment.id}
                        </small>
                      </div>
                      <strong>{formatCurrency(payment.amount, payment.currency)}</strong>
                      <StatusBadge status={payment.status} />
                    </article>
                  ))}
                </div>
              )}
            </Panel>
          </>
        )}
      </div>
    );
  }

  const total = resource.data.meta.total;
  const paidCount = allPayments.filter((payment) => payment.status === "payé").length;
  const pendingCount = allPayments.filter((payment) => payment.status === "en attente").length;
  const failedCount = allPayments.filter((payment) => payment.status === "échoué").length;

  return (
    <div className="workspace-view">
      <PageHeader
        eyebrow="Trésorerie"
        title="Les encaissements, sans rapprochement à l’aveugle."
        description={`${total} paiement${total > 1 ? "s" : ""} enregistré${total > 1 ? "s" : ""} · ${pendingCount} en attente · ${failedCount} échoué${failedCount > 1 ? "s" : ""}.`}
      />
      <ContextualGuide title="Commencez par les exceptions">
        Les paiements échoués et les échéances dépassées sont mis en avant avant l’historique
        complet.
      </ContextualGuide>
      {allPayments.length === 0 ? (
        <ResourceEmpty
          title="Aucun paiement enregistré"
          description="Les échéances créées dans votre organisation apparaîtront ici."
        />
      ) : (
        <>
          <div className="payment-metrics">
            <MetricCard
              label="Paiements chargés"
              value={String(allPayments.length)}
              trend={`${total} au total`}
              trendDirection="neutral"
              detail="jusqu’à 100 affichés"
              icon={<CircleDollarSign size={18} />}
            />
            <MetricCard
              label="Confirmés"
              value={String(paidCount)}
              trend="statut payé"
              trendDirection="neutral"
              detail="dans la liste chargée"
              icon={<CheckCircle2 size={18} />}
            />
            <MetricCard
              label="À suivre"
              value={String(pendingCount + failedCount)}
              trend={`${failedCount} échoué${failedCount > 1 ? "s" : ""}`}
              trendDirection="neutral"
              detail="dans la liste chargée"
              icon={<AlertTriangle size={18} />}
              tone="coral"
            />
          </div>
          {(failedCount > 0 || pendingCount > 0) && (
            <Panel className="payment-guidance" elevated>
              <span className="feature-icon feature-icon--amber">
                <AlertTriangle size={18} />
              </span>
              <div>
                <Badge tone="warning">À examiner</Badge>
                <h2>
                  {failedCount > 0
                    ? `${failedCount} paiement${failedCount > 1 ? "s ont" : " a"} échoué.`
                    : `${pendingCount} paiement${pendingCount > 1 ? "s sont" : " est"} en attente.`}
                </h2>
                <p>Ouvrez la liste pour retrouver le logement et l’échéance concernés.</p>
              </div>
            </Panel>
          )}
          <Panel className="collection-panel">
            <div className="collection-panel__toolbar">
              <div>
                <strong>{total} paiement{total > 1 ? "s" : ""}</strong>
              </div>
              <label className="collection-search collection-search--compact">
                <Search size={15} />
                <span className="sr-only">Rechercher un paiement</span>
                <input
                  type="search"
                  placeholder="Bien, référence ou locataire…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
            </div>
            {listedPayments.length === 0 ? (
              <ResourceEmpty
                title="Aucun résultat"
                description="Modifiez votre recherche pour retrouver un paiement."
              />
            ) : (
              <div className="data-table data-table--payment-page">
                <div className="data-table__head">
                  <span>Locataire & bien</span>
                  <span>Échéance</span>
                  <span>Payé le</span>
                  <span>Montant</span>
                  <span>Statut</span>
                  <span className="sr-only">Référence</span>
                </div>
                {listedPayments.map((payment) => (
                  <div className="data-table__row" key={payment.id}>
                    <span>
                      <strong>
                        Locataire {payment.tenantId ? payment.tenantId.slice(0, 8).toUpperCase() : "non renseigné"}
                      </strong>
                      <small>{payment.property}</small>
                    </span>
                    <span>{formatDate(payment.dueDate)}</span>
                    <span>{payment.paidAt ? formatDate(payment.paidAt) : "—"}</span>
                    <strong>{formatCurrency(payment.amount, payment.currency)}</strong>
                    <StatusBadge status={payment.status} />
                    <small>{payment.id}</small>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
