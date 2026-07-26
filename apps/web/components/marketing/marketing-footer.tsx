import Link from "next/link";
import { Brand } from "@/components/ui/brand";

export function MarketingFooter() {
  return (
    <footer className="marketing-footer">
      <div className="container marketing-footer__inner">
        <div>
          <Brand />
          <p>La gestion locative qui prend soin des faits et de la relation.</p>
        </div>
        <nav aria-label="Liens de pied de page">
          <a href="#gestion">La plateforme</a>
          <a href="#assistant">L’assistant</a>
          <Link href="/connexion">Connexion</Link>
          <Link href="/confidentialite">Confidentialité</Link>
        </nav>
        <p className="marketing-footer__legal">© 2026 RentEase · Tous droits réservés</p>
      </div>
    </footer>
  );
}
