import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  MessageSquareText,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

export function Hero() {
  return (
    <section className="hero hero--product">
      <div className="hero__glow hero__glow--one" aria-hidden="true" />
      <div className="hero__glow hero__glow--two" aria-hidden="true" />
      <div className="hero-orbit hero-orbit--one" aria-hidden="true" />
      <div className="hero-orbit hero-orbit--two" aria-hidden="true" />

      <div className="container hero__grid">
        <div className="hero__copy">
          <Badge tone="ai" className="hero__badge">
            <Sparkles size={14} aria-hidden="true" />
            Une gestion claire, du premier bail à la dernière intervention
          </Badge>
          <h1>
            Gérez vos locations.
            <span> Préservez la relation.</span>
          </h1>
          <p className="hero__lead">
            RentEase réunit logements, contrats, paiements, documents et demandes dans un espace
            que gestionnaires et locataires comprennent dès le premier regard.
          </p>
          <div className="hero__actions">
            <Link className="button button--primary button--lg" href="/connexion">
              Accéder à mon espace
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <a className="text-link" href="#parcours">
              Découvrir le parcours
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
          <ul className="hero__reassurance" aria-label="Points forts">
            <li>
              <Check size={15} aria-hidden="true" /> Prise en main guidée
            </li>
            <li>
              <Check size={15} aria-hidden="true" /> Historique partagé
            </li>
            <li>
              <Check size={15} aria-hidden="true" /> Décisions toujours confirmées
            </li>
          </ul>
        </div>

        <div className="product-story" aria-label="Exemple de suivi d’une demande">
          <div className="product-story__top">
            <span className="product-story__brand">
              <Building2 size={18} />
              Suivi du logement
            </span>
            <Badge tone="success">À jour</Badge>
          </div>
          <div className="product-story__home">
            <span className="product-story__plan" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <div>
              <small>Votre quotidien</small>
              <strong>Une information claire à chaque étape.</strong>
              <p>Contrat, paiement et intervention restent reliés au bon logement.</p>
            </div>
          </div>
          <div className="product-story__timeline">
            <article className="is-complete">
              <span>
                <MessageSquareText size={16} />
              </span>
              <div>
                <strong>Demande reçue</strong>
                <small>Le problème est décrit et confirmé.</small>
              </div>
              <CheckCircle2 size={17} />
            </article>
            <article className="is-active">
              <span>
                <Clock3 size={16} />
              </span>
              <div>
                <strong>Intervention organisée</strong>
                <small>Le rendez-vous et le responsable sont visibles.</small>
              </div>
              <i className="product-story__pulse" />
            </article>
            <article>
              <span>
                <FileText size={16} />
              </span>
              <div>
                <strong>Résolution confirmée</strong>
                <small>La preuve rejoint l’historique du dossier.</small>
              </div>
            </article>
          </div>
          <span className="product-story__assistant">
            <Sparkles size={15} />
            L’assistant guide, vous confirmez.
          </span>
        </div>
      </div>

      <div className="container hero__trust">
        <p>Un même fil conducteur pour toute la relation locative</p>
        <div>
          <span>LOGEMENTS</span>
          <span>CONTRATS</span>
          <span>PAIEMENTS</span>
          <span>INTERVENTIONS</span>
        </div>
      </div>
    </section>
  );
}
