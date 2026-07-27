import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, History, Layers3, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { ThemeSwitch } from "@/components/preferences/theme-switch";
import { Brand } from "@/components/ui/brand";

export const metadata: Metadata = {
  title: "Connexion",
  description: "Retrouvez votre espace RentEase.",
};

/** Décor uniquement : nombre de lots par niveau, du bas vers le haut. */
const AMBIENT_FLOORS = [4, 3, 4, 2];

const PROOF_POINTS = [
  { icon: Building2, label: "Accès par organisation" },
  { icon: ShieldCheck, label: "Session privée" },
  { icon: History, label: "Historique tracé" },
];

export default function LoginPage() {
  return (
    <main className="auth-page" id="contenu-principal">
      <section className="auth-story" aria-labelledby="auth-story-title">
        <div className="auth-story__top">
          <Brand />
          <ThemeSwitch compact />
        </div>

        <div className="auth-story__stage" aria-hidden="true">
          <div className="auth-tower">
            {AMBIENT_FLOORS.map((units, level) => (
              <span
                className="auth-tower__floor"
                key={level}
                style={{ "--floor-index": level } as CSSProperties}
              >
                {Array.from({ length: units }, (_, unit) => (
                  <i key={unit} />
                ))}
              </span>
            ))}
          </div>
        </div>

        <div className="auth-story__content">
          <span className="auth-story__eyebrow">
            <Layers3 size={14} aria-hidden="true" />
            Votre portefeuille, au repos
          </span>
          <h1 id="auth-story-title">Chaque porte retrouve son dossier.</h1>
          <p>
            Contrats, échéances et interventions vous attendent, rangés exactement là où vous
            les avez laissés.
          </p>
        </div>

        <ul className="auth-story__proof">
          {PROOF_POINTS.map(({ icon: Icon, label }) => (
            <li key={label}>
              <Icon size={14} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </section>

      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <Link className="auth-back" href="/">
            <ArrowLeft size={15} aria-hidden="true" />
            Retour à l’accueil
          </Link>
          <div className="auth-form-heading">
            <h2>Reprenez où vous en étiez.</h2>
            <p>Indiquez votre espace, puis vos identifiants.</p>
          </div>
          <LoginForm />
          <p className="auth-legal">
            En continuant, vous acceptez les{" "}
            <Link href="/confidentialite">conditions et la politique de confidentialité</Link> de
            RentEase.
          </p>
        </div>
      </section>
    </main>
  );
}
