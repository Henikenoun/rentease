import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/ui/brand";

export const metadata: Metadata = {
  title: "Confidentialité",
  description: "Principes de confidentialité de RentEase.",
};

export default function PrivacyPage() {
  return (
    <main className="legal-page" id="contenu-principal">
      <div className="legal-page__top">
        <Brand />
        <Link href="/">
          <ArrowLeft size={16} /> Retour à l’accueil
        </Link>
      </div>
      <article>
        <span className="legal-page__icon">
          <ShieldCheck size={25} />
        </span>
        <h1>Vos informations méritent une attention simple et constante.</h1>
        <p>
          RentEase utilise les informations de votre organisation uniquement pour fournir les
          fonctionnalités de gestion locative auxquelles vous avez accès.
        </p>
        <h2>Ce que vous partagez</h2>
        <p>
          Les informations de compte, logements, contrats, paiements, documents et demandes
          restent rattachées à votre organisation et visibles selon votre rôle.
        </p>
        <h2>Vos choix</h2>
        <p>
          Vous pouvez demander la consultation, la correction ou la suppression des informations
          qui vous concernent, dans les limites nécessaires à la conservation des dossiers
          locatifs et de leurs preuves.
        </p>
        <h2>Une question ?</h2>
        <p>
          Votre gestionnaire reste votre premier contact pour les informations liées à votre
          location. Les coordonnées d’assistance de votre organisation sont disponibles dans votre
          espace.
        </p>
      </article>
    </main>
  );
}
