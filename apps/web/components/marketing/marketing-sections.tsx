import {
  ArrowRight,
  BellRing,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  CircleDollarSign,
  FileCheck2,
  FolderLock,
  Home,
  Layers3,
  MessageSquareText,
  Sparkles,
  UserRoundCheck,
  WalletCards,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

const capabilities = [
  {
    icon: Layers3,
    title: "Immeubles & logements",
    copy: "Regroupez les lots par adresse et par étage, puis ouvrez chaque fiche sans perdre le contexte.",
    tone: "sage",
  },
  {
    icon: FileCheck2,
    title: "Contrats & validations",
    copy: "Préparez les conditions, le PDF, les versions et les accusés de réception dans un même dossier.",
    tone: "blue",
  },
  {
    icon: WalletCards,
    title: "Échéances & paiements",
    copy: "Voyez ce qui est attendu, encaissé ou en retard avant de prendre contact.",
    tone: "amber",
  },
  {
    icon: Wrench,
    title: "Demandes & interventions",
    copy: "Suivez le responsable, le rendez-vous, les échanges et la confirmation de résolution.",
    tone: "coral",
  },
];

export function MarketingSections() {
  return (
    <>
      <section className="section product-value-section" id="gestion">
        <div className="container">
          <div className="section-heading">
            <Badge tone="neutral">Tout reste relié</Badge>
            <h2>Le bon niveau de détail, au bon moment.</h2>
            <p>
              L’accueil montre ce qui demande votre attention. Les fiches expliquent ensuite
              chaque montant, décision et changement.
            </p>
          </div>
          <div className="capability-grid capability-grid--product">
            {capabilities.map(({ icon: Icon, title, copy, tone }) => (
              <article className="capability-card" key={title}>
                <span className={`feature-icon feature-icon--${tone}`}>
                  <Icon size={22} aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{copy}</p>
                <span className="capability-card__link">
                  Une fiche, un historique <ArrowRight size={15} />
                </span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section journey-section" id="parcours">
        <div className="container journey-layout">
          <div className="section-heading section-heading--left">
            <Badge tone="ai">Un parcours qui explique</Badge>
            <h2>Votre équipe sait quoi faire. Le locataire sait où en est sa demande.</h2>
            <p>
              RentEase transforme les changements de statut en étapes compréhensibles, visibles
              par les bonnes personnes.
            </p>
            <ul className="journey-benefits">
              <li>
                <Check size={16} /> Priorités et délais visibles
              </li>
              <li>
                <Check size={16} /> Messages rattachés au dossier
              </li>
              <li>
                <Check size={16} /> Résolution confirmée par le locataire
              </li>
            </ul>
          </div>
          <div className="journey-board">
            <div className="journey-board__heading">
              <span>
                <Wrench size={19} />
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
                  <Check size={15} />
                </span>
                <div>
                  <strong>Demande confirmée</strong>
                  <p>Le locataire a relu le résumé avant l’envoi.</p>
                </div>
              </article>
              <article className="active">
                <span>
                  <UserRoundCheck size={16} />
                </span>
                <div>
                  <strong>Responsable désigné</strong>
                  <p>Le rendez-vous est partagé dans la chronologie.</p>
                </div>
              </article>
              <article>
                <span>
                  <CheckCircle2 size={16} />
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

      <section className="section portfolio-story-section">
        <div className="container portfolio-story">
          <div className="portfolio-building" aria-hidden="true">
            <span className="portfolio-building__roof" />
            {[3, 2, 1, 0].map((floor) => (
              <span className="portfolio-building__floor" key={floor}>
                <i />
                <i />
                <i />
                <b>{floor === 0 ? "RDC" : `Étage ${floor}`}</b>
              </span>
            ))}
          </div>
          <div className="section-heading section-heading--left">
            <Badge tone="success">Votre portefeuille prend forme</Badge>
            <h2>Une adresse, ses étages, tous ses logements.</h2>
            <p>
              Passez de la vue immeuble à la fiche du lot, puis au contrat et à l’intervention
              concernée. La navigation suit votre manière de travailler.
            </p>
            <div className="portfolio-story__features">
              <span>
                <Building2 size={19} />
                <strong>Vue par immeuble</strong>
                <small>Occupation et disponibilité</small>
              </span>
              <span>
                <Home size={19} />
                <strong>Fiche du logement</strong>
                <small>Contrat et historique</small>
              </span>
              <span>
                <CircleDollarSign size={19} />
                <strong>Lecture financière</strong>
                <small>Attendu, encaissé, retard</small>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="section assistant-story-section" id="assistant">
        <div className="container assistant-story">
          <div className="assistant-story__copy">
            <Badge tone="ai">
              <Sparkles size={14} /> Assistant RentEase
            </Badge>
            <h2>Il pose les bonnes questions. Vous décidez de la suite.</h2>
            <p>
              Le locataire décrit son besoin avec ses mots. L’assistant structure les informations,
              présente un résumé à relire et attend une confirmation avant de créer la demande.
            </p>
            <ul>
              <li>
                <Check size={16} /> Guidage pas à pas
              </li>
              <li>
                <Check size={16} /> Confirmation explicite
              </li>
              <li>
                <Check size={16} /> Suivi visible par le gestionnaire
              </li>
            </ul>
          </div>
          <div className="assistant-conversation">
            <div className="assistant-conversation__top">
              <span>
                <Bot size={19} />
              </span>
              <div>
                <strong>Assistant RentEase</strong>
                <small>
                  <i /> Prêt à vous guider
                </small>
              </div>
            </div>
            <div className="assistant-conversation__messages">
              <p className="assistant-conversation__assistant">
                Décrivez ce que vous observez et depuis quand.
              </p>
              <p className="assistant-conversation__user">
                Une fuite apparaît sous l’évier depuis ce matin.
              </p>
              <div className="assistant-conversation__summary">
                <Badge tone="warning">À relire</Badge>
                <strong>Fuite sous l’évier</strong>
                <p>Le résumé est prêt. Rien ne sera envoyé sans confirmation.</p>
                <button type="button" tabIndex={-1}>
                  Confirmer la demande <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section role-section">
        <div className="container">
          <div className="section-heading">
            <Badge tone="neutral">Chacun voit ce qui le concerne</Badge>
            <h2>Deux espaces, une relation mieux organisée.</h2>
          </div>
          <div className="role-cards">
            <article>
              <span>
                <Building2 size={23} />
              </span>
              <small>Pour les gestionnaires</small>
              <h3>Pilotez sans perdre le détail.</h3>
              <ul>
                <li>
                  <BellRing size={15} /> File d’attention
                </li>
                <li>
                  <FolderLock size={15} /> Documents versionnés
                </li>
                <li>
                  <MessageSquareText size={15} /> Échanges par dossier
                </li>
              </ul>
            </article>
            <article>
              <span>
                <Home size={23} />
              </span>
              <small>Pour les locataires</small>
              <h3>Comprenez et suivez chaque étape.</h3>
              <ul>
                <li>
                  <WalletCards size={15} /> Échéances visibles
                </li>
                <li>
                  <FileCheck2 size={15} /> Contrat accessible
                </li>
                <li>
                  <Wrench size={15} /> Résolution à confirmer
                </li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section className="section confidence-section">
        <div className="container confidence-panel">
          <div>
            <Badge tone="success">Votre espace vous attend</Badge>
            <h2>Retrouvez la gestion locative telle qu’elle devrait être.</h2>
            <p>Claire pour votre équipe, rassurante pour vos locataires, facile à reprendre.</p>
          </div>
          <div className="confidence-panel__actions">
            <Link className="button button--primary button--lg" href="/connexion">
              Accéder à mon espace
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
