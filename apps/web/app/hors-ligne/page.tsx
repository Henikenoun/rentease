import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";
import { Brand } from "@/components/ui/brand";

export default function OfflinePage() {
  return (
    <main className="offline-page" id="contenu-principal">
      <Brand />
      <span className="offline-page__icon">
        <WifiOff size={30} />
      </span>
      <h1>La connexion fait une pause.</h1>
      <p>
        RentEase protège votre travail. Retrouvez toutes les données à jour dès que le réseau
        revient.
      </p>
      <Link className="button button--primary" href="/">
        <RefreshCw size={16} />
        Réessayer
      </Link>
    </main>
  );
}
