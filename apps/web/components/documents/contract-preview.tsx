import { Check, FileText, Home, UserRound } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/formatters";
import type { ApiLease } from "@/types/api";

export function ContractPreview({ lease }: { lease: ApiLease }) {
  return (
    <div className="contract-preview" aria-label="Aperçu du contrat">
      <div className="contract-preview__paper">
        <header>
          <span className="contract-preview__mark">
            <Home size={18} />
          </span>
          <div>
            <strong>RentEase</strong>
            <small>Dossier locatif</small>
          </div>
          <span>Version de travail</span>
        </header>
        <div className="contract-preview__title">
          <FileText size={23} />
          <h2>Contrat de location</h2>
          <p>{lease.property.name}</p>
        </div>
        <div className="contract-preview__parties">
          <span>
            <Home size={15} />
            <small>Logement</small>
            <strong>{lease.property.name}</strong>
            <p>{lease.property.city}</p>
          </span>
          <span>
            <UserRound size={15} />
            <small>Locataire</small>
            <strong>
              {lease.tenant.firstName} {lease.tenant.lastName}
            </strong>
            <p>{lease.tenant.email}</p>
          </span>
        </div>
        <dl>
          <div>
            <dt>Début</dt>
            <dd>{formatDate(lease.startsAt)}</dd>
          </div>
          <div>
            <dt>Fin</dt>
            <dd>{lease.endsAt ? formatDate(lease.endsAt) : "Non renseignée"}</dd>
          </div>
          <div>
            <dt>Loyer mensuel</dt>
            <dd>{formatCurrency(Number(lease.monthlyRent), lease.currency)}</dd>
          </div>
          <div>
            <dt>Dépôt</dt>
            <dd>{formatCurrency(Number(lease.depositAmount), lease.currency)}</dd>
          </div>
        </dl>
        <div className="contract-preview__clauses" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <footer>
          <span>
            <Check size={13} /> Informations du dossier
          </span>
          <span>Page 1</span>
        </footer>
      </div>
    </div>
  );
}
