import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ResidenceStage } from "@/components/marketing/residence-stage";

export function Hero() {
  return (
    <section className="landing-hero">
      <div className="container landing-hero__inner">
        <div className="landing-hero__thesis">
          <span className="landing-hero__eyebrow">Gestion locative</span>
          <h1>
            Un immeuble.
            <span>Chaque porte, son dossier.</span>
          </h1>
          <p className="landing-hero__lead">
            Contrats, échéances et interventions restent rattachés au bon logement.
          </p>
          <div className="landing-hero__actions">
            <Link className="button button--primary button--lg" href="/connexion">
              Accéder à mon espace
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <a className="text-link" href="#parcours">
              Découvrir le parcours
              <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
        </div>

        <ResidenceStage />
      </div>
    </section>
  );
}
