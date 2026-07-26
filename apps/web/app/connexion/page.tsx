import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check, ShieldCheck, Sparkles } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { ThemeSwitch } from "@/components/preferences/theme-switch";
import { Brand } from "@/components/ui/brand";

export const metadata: Metadata = {
  title: "Connexion",
  description: "Retrouvez votre espace RentEase.",
};

export default function LoginPage() {
  return (
    <main className="auth-page" id="contenu-principal">
      <section className="auth-story" aria-labelledby="auth-story-title">
        <div className="auth-story__top">
          <Brand />
          <ThemeSwitch compact />
        </div>
        <div className="auth-story__content">
          <span className="auth-story__eyebrow">
            <Sparkles size={15} aria-hidden="true" />
            Votre espace personnel
          </span>
          <h1 id="auth-story-title">Retrouvez ce qui compte, sans chercher.</h1>
          <p>
            Vos décisions, documents et échanges restent organisés autour de ce qui compte
            vraiment : une relation locative sereine.
          </p>
          <ul>
            <li>
              <Check size={16} aria-hidden="true" />
              Vision partagée et toujours à jour
            </li>
            <li>
              <Check size={16} aria-hidden="true" />
              Un assistant qui vous guide pas à pas
            </li>
            <li>
              <Check size={16} aria-hidden="true" />
              Vos informations restent privées dans votre espace
            </li>
          </ul>
        </div>
        <div className="auth-story__quote">
          <span>“</span>
          <p>Une bonne gestion explique chaque étape et laisse chacun avancer sereinement.</p>
        </div>
      </section>
      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <Link className="auth-back" href="/">
            <ArrowLeft size={16} aria-hidden="true" />
            Retour à l’accueil
          </Link>
          <div className="auth-form-heading">
            <span className="auth-form-heading__icon">
              <ShieldCheck size={21} aria-hidden="true" />
            </span>
            <h2>Heureux de vous revoir.</h2>
            <p>Connectez-vous pour reprendre votre activité.</p>
          </div>
          <LoginForm />
          <p className="auth-legal">
            En continuant, vous acceptez les conditions d’utilisation et la politique de
            confidentialité de RentEase.
          </p>
        </div>
      </section>
    </main>
  );
}
