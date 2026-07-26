import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { ThemeSwitch } from "@/components/preferences/theme-switch";
import { Brand } from "@/components/ui/brand";

export function MarketingHeader() {
  return (
    <header className="marketing-header">
      <div className="container marketing-header__inner">
        <Brand />
        <nav className="marketing-nav" aria-label="Navigation principale">
          <a href="#gestion">La plateforme</a>
          <a href="#parcours">Le suivi</a>
          <a href="#assistant">L’assistant</a>
        </nav>
        <div className="marketing-header__actions">
          <ThemeSwitch compact />
          <Link className="button button--primary button--sm" href="/connexion">
            Accéder à mon espace
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}
