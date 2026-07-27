import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/ui/brand";

export function MarketingFooter() {
  return (
    <footer className="marketing-footer">
      <div className="container marketing-footer__inner">
        <div className="marketing-footer__brand">
          <Brand />
          <p>La gestion locative qui prend soin des faits et de la relation.</p>
        </div>

        <div className="marketing-footer__columns">
          <nav className="marketing-footer__group" aria-label="Produit">
            <h2>Produit</h2>
            <a href="#gestion">La plateforme</a>
            <a href="#parcours">Le suivi</a>
          </nav>
          <nav className="marketing-footer__group" aria-label="Accès">
            <h2>Accès</h2>
            <Link href="/connexion">Connexion</Link>
            <Link href="/confidentialite">Confidentialité</Link>
          </nav>
        </div>

        <div className="marketing-footer__bottom">
          <p>© 2026 RentEase · Tous droits réservés</p>
          <Link className="button button--primary button--sm" href="/connexion">
            Accéder à mon espace
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
