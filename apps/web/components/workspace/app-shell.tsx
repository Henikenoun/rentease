"use client";

import {
  Bot,
  Building2,
  ChevronRight,
  CircleGauge,
  FileText,
  FolderLock,
  Home,
  Layers3,
  LogOut,
  Menu,
  MessageSquareWarning,
  WalletCards,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { AssistantLauncher } from "@/components/assistant/assistant-launcher";
import { ProductTour } from "@/components/guidance/product-tour";
import { ThemeSwitch } from "@/components/preferences/theme-switch";
import { Avatar } from "@/components/ui/avatar";
import { Brand } from "@/components/ui/brand";
import { WorkspaceTools } from "@/components/workspace/workspace-tools";
import { cn } from "@/lib/cn";
import { useAuth } from "@/providers/auth-provider";

interface NavigationItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: typeof Home;
}

interface NavigationGroup {
  label: string;
  items: NavigationItem[];
}

const managerNavigation: NavigationGroup[] = [
  {
    label: "Piloter",
    items: [
      {
        href: "/espace/tableau-de-bord",
        label: "Tableau de bord",
        shortLabel: "Accueil",
        icon: CircleGauge,
      },
      {
        href: "/espace/immeubles",
        label: "Immeubles & étages",
        shortLabel: "Immeubles",
        icon: Layers3,
      },
      {
        href: "/espace/biens",
        label: "Tous les logements",
        shortLabel: "Biens",
        icon: Building2,
      },
    ],
  },
  {
    label: "Gérer",
    items: [
      {
        href: "/espace/contrats",
        label: "Contrats",
        shortLabel: "Contrats",
        icon: FileText,
      },
      {
        href: "/espace/documents",
        label: "Documents",
        shortLabel: "Documents",
        icon: FolderLock,
      },
      {
        href: "/espace/paiements",
        label: "Paiements",
        shortLabel: "Paiements",
        icon: WalletCards,
      },
      {
        href: "/espace/reclamations",
        label: "Réclamations",
        shortLabel: "Demandes",
        icon: MessageSquareWarning,
      },
    ],
  },
  {
    label: "Être accompagné",
    items: [
      {
        href: "/espace/assistant",
        label: "Assistant RentEase",
        shortLabel: "Assistant",
        icon: Bot,
      },
    ],
  },
];

const tenantNavigation: NavigationGroup[] = [
  {
    label: "Mon quotidien",
    items: [
      {
        href: "/espace/tableau-de-bord",
        label: "Mon accueil",
        shortLabel: "Accueil",
        icon: Home,
      },
      {
        href: "/espace/biens",
        label: "Mon logement",
        shortLabel: "Logement",
        icon: Building2,
      },
      {
        href: "/espace/paiements",
        label: "Mes paiements",
        shortLabel: "Paiements",
        icon: WalletCards,
      },
      {
        href: "/espace/reclamations",
        label: "Mes demandes",
        shortLabel: "Demandes",
        icon: MessageSquareWarning,
      },
      {
        href: "/espace/documents",
        label: "Mes documents",
        shortLabel: "Documents",
        icon: FolderLock,
      },
      {
        href: "/espace/assistant",
        label: "Assistant RentEase",
        shortLabel: "Assistant",
        icon: Bot,
      },
    ],
  },
];

function isPathActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isTenant = user?.role === "TENANT";
  const navigation = isTenant ? tenantNavigation : managerNavigation;
  const allItems = navigation.flatMap((group) => group.items);
  const currentPage = allItems.find((item) => isPathActive(pathname, item.href));

  const profile = useMemo(
    () => ({
      firstName: user?.firstName ?? "",
      lastName: user?.lastName ?? "",
      label: user?.role === "TENANT" ? "Locataire" : "Gestionnaire",
    }),
    [user],
  );

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      // The local session is cleared even if the server is temporarily unreachable.
    } finally {
      router.replace("/connexion");
      router.refresh();
    }
  };

  if (!user) return null;

  return (
    <div className="app-shell">
      <aside className={cn("sidebar", mobileOpen && "sidebar--open")}>
        <div className="sidebar__brand-row">
          <Brand />
          <button
            className="sidebar__close"
            type="button"
            aria-label="Fermer le menu"
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <div className="portfolio-select" aria-label="Espace actuel">
          <span className="portfolio-select__mark">
            {profile.firstName.charAt(0)}
            {profile.lastName.charAt(0)}
          </span>
          <div>
            <small>Votre espace</small>
            <strong>
              {profile.firstName} {profile.lastName}
            </strong>
          </div>
          <ChevronRight size={15} aria-hidden="true" />
        </div>

        <nav className="sidebar__nav" aria-label="Navigation de votre espace">
          {navigation.map((group, groupIndex) => (
            <div className="sidebar__group" key={group.label}>
              <span
                className={cn(
                  "sidebar__section-label",
                  groupIndex > 0 && "sidebar__section-label--second",
                )}
              >
                {group.label}
              </span>
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = isPathActive(pathname, href);
                return (
                  <Link
                    className={cn("sidebar-link", active && "sidebar-link--active")}
                    href={href}
                    key={href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileOpen(false)}
                  >
                    <Icon size={19} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar__footer">
          <ThemeSwitch />
          <button
            className="sidebar-link"
            type="button"
            disabled={isLoggingOut}
            onClick={() => void handleLogout()}
          >
            <LogOut size={18} aria-hidden="true" />
            <span>{isLoggingOut ? "Déconnexion…" : "Se déconnecter"}</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <button
          className="sidebar-overlay"
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="app-main">
        <header className="topbar">
          <div className="topbar__start">
            <button
              className="icon-button mobile-menu-button"
              type="button"
              aria-label="Ouvrir le menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div>
              <small>{isTenant ? "Mon espace locataire" : "Espace de gestion"}</small>
              <strong>{currentPage?.label ?? "RentEase"}</strong>
            </div>
          </div>

          <div className="topbar__actions">
            <WorkspaceTools user={user} />
            <div className="topbar-profile">
              <Avatar firstName={profile.firstName} lastName={profile.lastName} />
              <div>
                <strong>
                  {profile.firstName} {profile.lastName}
                </strong>
                <small>{profile.label}</small>
              </div>
            </div>
          </div>
        </header>

        <main className="workspace-content" id="contenu-principal">
          {children}
        </main>
      </div>

      <AssistantLauncher />
      <ProductTour user={user} />

      <nav className="mobile-bottom-nav" aria-label="Navigation mobile">
        {allItems.slice(0, 5).map(({ href, shortLabel, icon: Icon }) => (
          <Link
            className={cn(isPathActive(pathname, href) && "active")}
            href={href}
            key={href}
            aria-current={isPathActive(pathname, href) ? "page" : undefined}
          >
            <Icon size={20} />
            <span>{shortLabel}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
