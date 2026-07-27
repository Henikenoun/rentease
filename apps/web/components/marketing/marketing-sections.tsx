import {
  Check,
  CheckCircle2,
  FileCheck2,
  Layers3,
  UserRoundCheck,
  WalletCards,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const capabilities = [
  {
    icon: Layers3,
    title: "Immeubles & logements",
    copy: "Les lots regroupés par adresse et par étage.",
    tone: "brand",
  },
  {
    icon: FileCheck2,
    title: "Contrats & validations",
    copy: "Conditions, PDF, versions et accusés dans un même dossier.",
    tone: "blue",
  },
  {
    icon: WalletCards,
    title: "Échéances & paiements",
    copy: "Ce qui est attendu, encaissé ou en retard.",
    tone: "amber",
  },
  {
    icon: Wrench,
    title: "Demandes & interventions",
    copy: "Responsable, rendez-vous et confirmation de résolution.",
    tone: "accent",
  },
];

export function MarketingSections() {
  return (
    <>
      <section className="capability-section" id="gestion">
        <div className="container">
          <div className="capability-section__head">
            <span className="capability-section__eyebrow">Tout reste relié</span>
            <h2>Le bon niveau de détail, au bon moment.</h2>
          </div>

          <div className="capability-band">
            {capabilities.map(({ icon: Icon, title, copy, tone }) => (
              <article className="capability-band__item" key={title} data-tone={tone}>
                <span className="capability-band__rule" aria-hidden="true" />
                <span className="capability-band__icon">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section journey-section" id="parcours">
        <div className="container journey-layout">
          <div className="section-heading section-heading--left">
            <Badge tone="ai">Un parcours qui explique</Badge>
            <h2>Le locataire sait où en est sa demande.</h2>
            <p>
              Chaque changement de statut devient une étape lisible, visible par les bonnes
              personnes. L’assistant guide la saisie ; une personne confirme toujours.
            </p>
            <ul className="journey-benefits">
              <li>
                <Check size={15} /> Priorités et délais visibles
              </li>
              <li>
                <Check size={15} /> Messages rattachés au dossier
              </li>
              <li>
                <Check size={15} /> Résolution confirmée par le locataire
              </li>
            </ul>
          </div>
          <div className="journey-board">
            <div className="journey-board__heading">
              <span>
                <Wrench size={18} />
              </span>
              <div>
                <small>Demande du logement</small>
                <strong>Suivi de l’intervention</strong>
              </div>
              <Badge tone="warning">En cours</Badge>
            </div>
            <div className="journey-board__steps">
              <article className="complete">
                <span>
                  <Check size={14} />
                </span>
                <div>
                  <strong>Demande confirmée</strong>
                  <p>Le locataire a relu le résumé avant l’envoi.</p>
                </div>
              </article>
              <article className="active">
                <span>
                  <UserRoundCheck size={15} />
                </span>
                <div>
                  <strong>Responsable désigné</strong>
                  <p>Le rendez-vous est partagé dans la chronologie.</p>
                </div>
              </article>
              <article>
                <span>
                  <CheckCircle2 size={15} />
                </span>
                <div>
                  <strong>Résolution à confirmer</strong>
                  <p>Le dossier reste ouvert jusqu’au retour du locataire.</p>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
