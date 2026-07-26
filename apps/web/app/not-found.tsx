import Link from "next/link";
import { ArrowLeft, MapPinOff } from "lucide-react";
import { Brand } from "@/components/ui/brand";

export default function NotFound() {
  return (
    <main className="offline-page" id="contenu-principal">
      <Brand />
      <span className="offline-page__icon">
        <MapPinOff size={30} />
      </span>
      <h1>Cette adresse reste introuvable.</h1>
      <p>Le contenu a peut-être changé de place. Revenez à l’accueil pour retrouver votre chemin.</p>
      <Link className="button button--primary" href="/">
        <ArrowLeft size={16} />
        Retour à l’accueil
      </Link>
    </main>
  );
}
