import { Check } from "lucide-react";
import Image from "next/image";
import { acknowledgementLabels } from "@/lib/document-presenters";
import { formatCurrency, formatDate } from "@/lib/formatters";
import type { ApiLease } from "@/types/api";

/** Intitulés d'articles : le corps reste une trame tant que le PDF n'est pas généré. */
const ARTICLES = [
  "Objet du contrat",
  "Durée et renouvellement",
  "Loyer et charges",
  "Dépôt de garantie",
  "Obligations des parties",
];

const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30.44;

function describeDuration(startsAt: string, endsAt?: string | null): string {
  if (!endsAt) {
    return "Durée ouverte";
  }
  const months = Math.max(
    0,
    Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / MS_PER_MONTH),
  );
  if (months < 12) {
    return `${months} mois`;
  }
  const years = Math.floor(months / 12);
  const remainder = months % 12;
  const yearLabel = `${years} an${years > 1 ? "s" : ""}`;
  return remainder > 0 ? `${yearLabel} et ${remainder} mois` : yearLabel;
}

export function ContractPreview({ lease }: { lease: ApiLease }) {
  const terms: { label: string; value: string; strong?: boolean }[] = [
    { label: "Prise d’effet", value: formatDate(lease.startsAt) },
    {
      label: "Échéance",
      value: lease.endsAt ? formatDate(lease.endsAt) : "Non renseignée",
    },
    { label: "Durée", value: describeDuration(lease.startsAt, lease.endsAt) },
    {
      label: "Loyer mensuel",
      value: formatCurrency(Number(lease.monthlyRent), lease.currency),
      strong: true,
    },
    {
      label: "Dépôt de garantie",
      value: formatCurrency(Number(lease.depositAmount), lease.currency),
      strong: true,
    },
  ];

  return (
    <div className="contract-preview" aria-label="Aperçu du contrat">
      <article className="contract-paper">
        <header className="contract-paper__head">
          <Image
            className="contract-paper__logo"
            src="/logo.png"
            alt="Groupe DRISS"
            width={187}
            height={97}
            priority={false}
          />
          <span className="contract-paper__stamp">
            {lease.signatureStatus
              ? acknowledgementLabels[lease.signatureStatus]
              : "Version de travail"}
          </span>
        </header>

        <div className="contract-paper__title">
          <h2>Contrat de location</h2>
          <p>Référence {lease.property.reference}</p>
        </div>

        <div className="contract-paper__parties">
          <section>
            <small>Le bien</small>
            <strong>{lease.property.name}</strong>
            <p>{lease.property.city}</p>
          </section>
          <section>
            <small>Le locataire</small>
            <strong>
              {lease.tenant.firstName} {lease.tenant.lastName}
            </strong>
            <p>{lease.tenant.email}</p>
          </section>
        </div>

        <section className="contract-paper__block">
          <h3>Conditions financières</h3>
          <dl className="contract-terms">
            {terms.map(({ label, value, strong }) => (
              <div className={strong ? "is-strong" : undefined} key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="contract-paper__block">
          <h3>Articles</h3>
          <ol className="contract-articles">
            {ARTICLES.map((title, index) => (
              <li key={title}>
                <strong>
                  Article {index + 1} — {title}
                </strong>
                <span aria-hidden="true" />
                <span aria-hidden="true" />
              </li>
            ))}
          </ol>
        </section>

        <div className="contract-paper__signatures">
          {["Le bailleur", "Le locataire"].map((role) => (
            <div key={role}>
              <small>{role}</small>
              <span aria-hidden="true" />
              <em>Date et signature</em>
            </div>
          ))}
        </div>

        <footer className="contract-paper__foot">
          <span>
            <Check size={12} aria-hidden="true" /> Informations du dossier
          </span>
          <span>Page 1 / 1</span>
        </footer>
      </article>
    </div>
  );
}
