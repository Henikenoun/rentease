import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  FileText,
  Home,
  MessageSquareWarning,
  TrendingUp,
  WalletCards,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import {
  ClaimsStatusChart,
  PropertyRevenueBars,
  RevenueAreaChart,
} from "@/components/dashboard/dashboard-charts";
import { GettingStartedChecklist } from "@/components/guidance/getting-started-checklist";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { MetricCard } from "@/components/workspace/metric-card";
import { ResourceEmpty } from "@/components/workspace/resource-state";
import { formatCurrency, formatDate } from "@/lib/formatters";
import type { ManagerDashboardSummary, TenantDashboardSummary } from "@/types/api";
import { useAuth } from "@/providers/auth-provider";

const propertyStatusLabels: Record<keyof ManagerDashboardSummary["properties"], string> = {
  AVAILABLE: "Disponibles",
  OCCUPIED: "Occupés",
  MAINTENANCE: "En maintenance",
  ARCHIVED: "Archivés",
};

function daysBetween(from: Date, to: Date): number {
  return Math.ceil((to.getTime() - from.getTime()) / 86_400_000);
}

export function AuthenticatedManagerDashboard({
  summary,
}: {
  summary: ManagerDashboardSummary;
}) {
  const { user } = useAuth();
  const activePropertyCount = Object.entries(summary.properties)
    .filter(([status]) => status !== "ARCHIVED")
    .reduce((total, [, count]) => total + (count ?? 0), 0);
  const expected = Number(summary.payments.expectedThisMonth ?? 0);
  const collected = Number(summary.payments.paidThisMonth);
  const collectionRate =
    summary.payments.collectionRate ??
    (expected > 0 ? Math.round((collected / expected) * 1_000) / 10 : null);
  const expiringLeases = summary.expiringLeases ?? [];
  const urgentAttention = summary.claims.emergency > 0;
  const overdueAttention = summary.payments.overdue > 0;
  const firstAttention = urgentAttention
    ? {
        tone: "danger" as const,
        label: "À traiter maintenant",
        title: `${summary.claims.emergency} demande${
          summary.claims.emergency > 1 ? "s urgentes attendent" : " urgente attend"
        } votre décision.`,
        description:
          "Ouvrez la file pour vérifier la situation, prendre contact et organiser la suite.",
        href: "/espace/reclamations?priorite=EMERGENCY",
        cta: "Examiner les urgences",
        icon: AlertTriangle,
      }
    : overdueAttention
      ? {
          tone: "warning" as const,
          label: "À vérifier aujourd’hui",
          title: `${summary.payments.overdue} échéance${
            summary.payments.overdue > 1 ? "s sont dépassées" : " est dépassée"
          }.`,
          description:
            "Retrouvez le détail avant de contacter le locataire ou de mettre à jour le paiement.",
          href: "/espace/paiements",
          cta: "Voir les échéances",
          icon: WalletCards,
        }
      : expiringLeases.length > 0
        ? {
            tone: "info" as const,
            label: "À anticiper",
            title: `${expiringLeases.length} contrat${
              expiringLeases.length > 1 ? "s arrivent" : " arrive"
            } bientôt à échéance.`,
            description: "Préparez les prochains échanges pendant que tout est encore simple.",
            href: "/espace/contrats",
            cta: "Préparer les renouvellements",
            icon: CalendarClock,
          }
        : {
            tone: "success" as const,
            label: "Tout est sous contrôle",
            title: "Aucune urgence ne demande votre attention immédiate.",
            description:
              "Vous pouvez poursuivre avec l’analyse du portefeuille ou préparer vos prochaines échéances.",
            href: "/espace/immeubles",
            cta: "Parcourir le portefeuille",
            icon: CheckCircle2,
          };
  const AttentionIcon = firstAttention.icon;

  return (
    <div className="manager-dashboard">
      {user && <GettingStartedChecklist summary={summary} userId={user.id} />}
      <Panel className={`attention-hero attention-hero--${firstAttention.tone}`} elevated>
        <div className="attention-hero__icon">
          <AttentionIcon size={25} />
        </div>
        <div className="attention-hero__copy">
          <Badge tone={firstAttention.tone}>{firstAttention.label}</Badge>
          <h2>{firstAttention.title}</h2>
          <p>{firstAttention.description}</p>
        </div>
        <Link className="button button--primary" href={firstAttention.href}>
          {firstAttention.cta}
          <ArrowRight size={17} />
        </Link>
      </Panel>

      <div className="dashboard-kpis">
        <MetricCard
          label="Encaissé ce mois"
          value={formatCurrency(collected, summary.currency)}
          trend={
            collectionRate === null
              ? "première période"
              : `${collectionRate.toLocaleString("fr-FR")} % attendu`
          }
          trendDirection="neutral"
          detail={
            expected > 0 ? `sur ${formatCurrency(expected, summary.currency)}` : "paiements confirmés"
          }
          icon={<CircleDollarSign size={20} />}
        />
        <MetricCard
          label="Occupation"
          value={`${summary.occupancyRate.toLocaleString("fr-FR")} %`}
          trend={`${summary.liveLeases} contrat${summary.liveLeases > 1 ? "s" : ""} en cours`}
          trendDirection="neutral"
          detail={`${activePropertyCount} logements suivis`}
          icon={<Home size={20} />}
          tone="blue"
        />
        <MetricCard
          label="Demandes ouvertes"
          value={String(summary.claims.open)}
          trend={
            summary.claims.emergency > 0
              ? `${summary.claims.emergency} urgente${summary.claims.emergency > 1 ? "s" : ""}`
              : "aucune urgence"
          }
          trendDirection="neutral"
          detail={
            summary.claims.slaBreaches
              ? `${summary.claims.slaBreaches} délai${summary.claims.slaBreaches > 1 ? "s" : ""} dépassé${summary.claims.slaBreaches > 1 ? "s" : ""}`
              : "suivi à jour"
          }
          icon={<Wrench size={20} />}
          tone="coral"
        />
        <MetricCard
          label="Échéances dépassées"
          value={String(summary.payments.overdue)}
          trend={
            summary.payments.overdueAmount
              ? formatCurrency(Number(summary.payments.overdueAmount), summary.currency)
              : "à rapprocher"
          }
          trendDirection="neutral"
          detail="paiements en attente"
          icon={<Clock3 size={20} />}
          tone="amber"
        />
      </div>

      <div className="analytics-grid">
        <Panel className="analytics-panel analytics-panel--wide">
          <div className="panel-heading">
            <div>
              <span>Encaissements</span>
              <h2>Évolution sur six mois</h2>
            </div>
            <Link className="quiet-link" href="/espace/paiements">
              Voir les paiements <ArrowRight size={14} />
            </Link>
          </div>
          <RevenueAreaChart series={summary.payments.series} currency={summary.currency} />
        </Panel>

        <Panel className="analytics-panel">
          <div className="panel-heading">
            <div>
              <span>Réclamations</span>
              <h2>Répartition des dossiers</h2>
            </div>
          </div>
          <ClaimsStatusChart values={summary.claims.byStatus} />
        </Panel>
      </div>

      <div className="dashboard-detail-grid">
        <Panel>
          <div className="panel-heading">
            <div>
              <span>Portefeuille</span>
              <h2>Revenus par logement</h2>
            </div>
            <TrendingUp size={20} className="panel-heading__icon" />
          </div>
          <PropertyRevenueBars
            values={summary.payments.paidByProperty}
            currency={summary.currency}
          />
        </Panel>

        <Panel>
          <div className="panel-heading">
            <div>
              <span>Occupation</span>
              <h2>État des logements</h2>
            </div>
            <Link className="quiet-link" href="/espace/biens">
              Tout voir <ArrowRight size={14} />
            </Link>
          </div>
          <div className="portfolio-status-list">
            {Object.entries(summary.properties).map(([status, count]) => {
              const total = Math.max(activePropertyCount, 1);
              const ratio = ((count ?? 0) / total) * 100;
              return (
                <div key={status}>
                  <span>
                    <i className={`property-status-dot property-status-dot--${status.toLowerCase()}`} />
                    {propertyStatusLabels[status as keyof typeof propertyStatusLabels]}
                  </span>
                  <span className="portfolio-status-list__bar">
                    <i style={{ width: `${Math.min(ratio, 100)}%` }} />
                  </span>
                  <strong>{count ?? 0}</strong>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel>
          <div className="panel-heading">
            <div>
              <span>Prochaines étapes</span>
              <h2>Contrats à anticiper</h2>
            </div>
            <CalendarClock size={20} className="panel-heading__icon" />
          </div>
          {expiringLeases.length > 0 ? (
            <div className="attention-list">
              {expiringLeases.slice(0, 4).map((lease) => (
                <Link href={`/espace/contrats/${lease.id}`} key={lease.id}>
                  <span className="attention-list__date">
                    <strong>
                      {formatDate(lease.endsAt, { day: "2-digit", month: "short" })}
                    </strong>
                  </span>
                  <span>
                    <strong>{lease.propertyName}</strong>
                    <small>{lease.tenantName}</small>
                  </span>
                  <ArrowRight size={15} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="calm-empty">
              <CheckCircle2 size={22} />
              <div>
                <strong>Aucune échéance proche</strong>
                <p>Les renouvellements à préparer apparaîtront ici.</p>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <p className="dashboard-updated">
        Dernière mise à jour : {formatDate(summary.generatedAt)} à{" "}
        {new Intl.DateTimeFormat("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date(summary.generatedAt))}
      </p>
    </div>
  );
}

export function AuthenticatedTenantDashboard({
  summary,
}: {
  summary: TenantDashboardSummary;
}) {
  const lease = summary.lease;
  if (!lease) {
    return (
      <ResourceEmpty
        title="Aucun contrat en cours"
        description="Votre gestionnaire pourra rattacher votre logement et votre contrat à cet espace."
      />
    );
  }

  const nextPayment = summary.payments.next;
  const leaseEnd = lease.endsAt ? new Date(lease.endsAt) : null;
  const daysRemaining = leaseEnd ? daysBetween(new Date(), leaseEnd) : null;
  const nextPaymentDays = nextPayment ? daysBetween(new Date(), new Date(nextPayment.dueAt)) : null;
  const currency = nextPayment?.currency ?? lease.currency;
  const needsAttention =
    (nextPaymentDays !== null && nextPaymentDays < 0) || summary.claims.open > 0;

  return (
    <div className="tenant-dashboard">
      <Panel className="tenant-welcome-card" elevated>
        <div className="tenant-welcome-card__visual" aria-hidden="true">
          <span className="building-plan">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
        </div>
        <div className="tenant-welcome-card__content">
          <Badge tone={needsAttention ? "info" : "success"}>
            {needsAttention ? <CalendarClock size={14} /> : <CheckCircle2 size={14} />}
            {needsAttention ? "Votre suivi" : "Tout est à jour"}
          </Badge>
          <h2>{lease.property.name}</h2>
          <p>
            {lease.property.city} · {lease.property.reference}
          </p>
          <div className="tenant-home-facts">
            <span>
              <FileText size={18} />
              <small>Contrat jusqu’au</small>
              <strong>{lease.endsAt ? formatDate(lease.endsAt) : "Durée non renseignée"}</strong>
            </span>
            <span>
              <CircleDollarSign size={18} />
              <small>Prochaine échéance</small>
              <strong>
                {nextPayment
                  ? `${formatCurrency(Number(nextPayment.amount), nextPayment.currency)} · ${formatDate(
                      nextPayment.dueAt,
                    )}`
                  : "Aucune échéance en attente"}
              </strong>
            </span>
          </div>
        </div>
      </Panel>

      <div className="dashboard-kpis dashboard-kpis--tenant">
        <MetricCard
          label="Loyer mensuel"
          value={formatCurrency(Number(lease.monthlyRent), lease.currency)}
          trend={lease.property.reference}
          trendDirection="neutral"
          detail="hors autres frais"
          icon={<CircleDollarSign size={20} />}
        />
        <MetricCard
          label="Fin du contrat"
          value={
            lease.endsAt
              ? formatDate(lease.endsAt, { day: "2-digit", month: "short" })
              : "À confirmer"
          }
          trend={
            daysRemaining === null
              ? "date à préciser"
              : daysRemaining >= 0
                ? `${daysRemaining} jours restants`
                : "échéance passée"
          }
          trendDirection="neutral"
          detail="consultez votre contrat"
          icon={<FileText size={20} />}
          tone="blue"
        />
        <MetricCard
          label="Paiements en attente"
          value={String(summary.payments.pendingCount)}
          trend={
            nextPaymentDays === null
              ? "aucune échéance"
              : nextPaymentDays >= 0
                ? `dans ${nextPaymentDays} jours`
                : `${Math.abs(nextPaymentDays)} jours de retard`
          }
          trendDirection="neutral"
          detail={
            summary.payments.pendingCount > 0
              ? formatCurrency(Number(summary.payments.pendingTotal), currency)
              : "vous êtes à jour"
          }
          icon={<WalletCards size={20} />}
          tone="amber"
        />
        <MetricCard
          label="Demandes ouvertes"
          value={String(summary.claims.open)}
          trend={summary.claims.open > 0 ? "suivi en cours" : "aucune demande"}
          trendDirection="neutral"
          detail="pour votre logement"
          icon={<MessageSquareWarning size={20} />}
          tone="coral"
        />
      </div>

      <div className="tenant-guidance-grid">
        <Panel className="tenant-next-action" elevated>
          <span className="tenant-next-action__number">01</span>
          <div>
            <Badge tone={nextPayment ? "info" : "success"}>
              {nextPayment ? "Votre prochaine étape" : "Rien à faire pour le moment"}
            </Badge>
            <h2>
              {nextPayment
                ? `Votre prochaine échéance est prévue le ${formatDate(nextPayment.dueAt)}.`
                : "Vos paiements sont à jour."}
            </h2>
            <p>
              {nextPayment
                ? "Retrouvez le montant, la date et votre historique avant de procéder."
                : "Nous vous préviendrons lorsqu’une nouvelle échéance sera disponible."}
            </p>
          </div>
          <Link className="button button--primary" href="/espace/paiements">
            Voir mes paiements <ArrowRight size={16} />
          </Link>
        </Panel>

        <Panel className="tenant-help-panel">
          <span className="tenant-help-panel__icon">
            <Wrench size={23} />
          </span>
          <h2>Un souci dans votre logement ?</h2>
          <p>
            Décrivez ce que vous observez. L’assistant pose les bonnes questions et vous laisse
            confirmer avant l’envoi.
          </p>
          <div>
            <Link className="button button--secondary" href="/espace/assistant">
              Être guidé
            </Link>
            <Link className="quiet-link" href="/espace/reclamations">
              Suivre mes demandes <ArrowRight size={14} />
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
