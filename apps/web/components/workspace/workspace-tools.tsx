"use client";

import {
  Bell,
  Building2,
  CircleHelp,
  FilePlus2,
  FileText,
  Home,
  MessageSquarePlus,
  Plus,
  Search,
  Sparkles,
  WalletCards,
  Wrench,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { User } from "@/types/domain";

interface ToolLink {
  label: string;
  description: string;
  href: string;
  icon: typeof Home;
  roles?: User["role"][];
}

const searchableLinks: ToolLink[] = [
  {
    label: "Tableau de bord",
    description: "Priorités, indicateurs et activité",
    href: "/espace/tableau-de-bord",
    icon: Home,
  },
  {
    label: "Immeubles",
    description: "Résidences, étages et lots",
    href: "/espace/immeubles",
    icon: Building2,
    roles: ["MANAGER"],
  },
  {
    label: "Biens",
    description: "Logements et informations locatives",
    href: "/espace/biens",
    icon: Building2,
  },
  {
    label: "Contrats",
    description: "Baux, validations et échéances",
    href: "/espace/contrats",
    icon: FileText,
  },
  {
    label: "Paiements",
    description: "Échéances et encaissements",
    href: "/espace/paiements",
    icon: WalletCards,
  },
  {
    label: "Réclamations",
    description: "Demandes et interventions",
    href: "/espace/reclamations",
    icon: Wrench,
  },
  {
    label: "Documents",
    description: "Contrats, quittances et justificatifs",
    href: "/espace/documents",
    icon: FileText,
  },
  {
    label: "Assistant RentEase",
    description: "Être guidé ou retrouver une information",
    href: "/espace/assistant",
    icon: Sparkles,
  },
];

function roleCanAccess(link: ToolLink, role: User["role"]): boolean {
  return !link.roles || link.roles.includes(role);
}

export function WorkspaceTools({ user }: { user: User }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [activePanel, setActivePanel] = useState<"search" | "notifications" | "help" | "quick" | null>(
    null,
  );
  const [query, setQuery] = useState("");
  const isTenant = user.role === "TENANT";

  const results = useMemo(() => {
    const allowed = searchableLinks.filter((link) => roleCanAccess(link, user.role));
    const normalized = query.trim().toLocaleLowerCase("fr");
    return normalized
      ? allowed.filter((link) =>
          `${link.label} ${link.description}`.toLocaleLowerCase("fr").includes(normalized),
        )
      : allowed;
  }, [query, user.role]);

  useEffect(() => {
    if (!activePanel) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActivePanel(null);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setActivePanel("search");
      }
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [activePanel]);

  useEffect(() => {
    const open = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setActivePanel("search");
      }
    };
    document.addEventListener("keydown", open);
    return () => document.removeEventListener("keydown", open);
  }, []);

  const navigate = (href: string) => {
    setActivePanel(null);
    setQuery("");
    router.push(href);
  };

  const quickActions: ToolLink[] = isTenant
    ? [
        {
          label: "Signaler un problème",
          description: "Créer une demande guidée",
          href: "/espace/reclamations?nouvelle=1",
          icon: MessageSquarePlus,
        },
        {
          label: "Ouvrir l’assistant",
          description: "Décrire votre besoin avec vos mots",
          href: "/espace/assistant",
          icon: Sparkles,
        },
      ]
    : [
        {
          label: "Ajouter un bien",
          description: "Renseigner un nouveau logement",
          href: "/espace/biens?creation=1",
          icon: Building2,
        },
        {
          label: "Préparer un contrat",
          description: "Créer un dossier locatif",
          href: "/espace/contrats/nouveau",
          icon: FilePlus2,
        },
        {
          label: "Examiner les urgences",
          description: "Ouvrir la file des demandes",
          href: "/espace/reclamations?priorite=EMERGENCY",
          icon: Wrench,
        },
      ];

  return (
    <>
      <div className="workspace-tools">
        <button
          className="topbar-search"
          type="button"
          onClick={() => setActivePanel("search")}
          aria-label="Rechercher dans votre espace"
        >
          <Search size={16} aria-hidden="true" />
          <span>Rechercher</span>
          <kbd>⌘ K</kbd>
        </button>
        <button
          className="icon-button"
          type="button"
          aria-label="Aide et prise en main"
          aria-expanded={activePanel === "help"}
          onClick={() => setActivePanel(activePanel === "help" ? null : "help")}
        >
          <CircleHelp size={19} />
        </button>
        <button
          className="icon-button notification-button"
          type="button"
          aria-label="Notifications"
          aria-expanded={activePanel === "notifications"}
          onClick={() =>
            setActivePanel(activePanel === "notifications" ? null : "notifications")
          }
        >
          <Bell size={18} />
        </button>
        <Button
          className="quick-create-button"
          size="sm"
          icon={<Plus size={16} />}
          aria-expanded={activePanel === "quick"}
          onClick={() => setActivePanel(activePanel === "quick" ? null : "quick")}
        >
          Nouveau
        </Button>
      </div>

      {activePanel && (
        <div
          className="workspace-popover-layer"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActivePanel(null);
          }}
        >
          <div
            className={`workspace-popover workspace-popover--${activePanel}`}
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={
              activePanel === "search"
                ? "Recherche"
                : activePanel === "help"
                  ? "Aide"
                  : activePanel === "quick"
                    ? "Créer"
                    : "Notifications"
            }
          >
            <div className="workspace-popover__header">
              <div>
                <small>
                  {activePanel === "search"
                    ? "Accès rapide"
                    : activePanel === "help"
                      ? "Prise en main"
                      : activePanel === "quick"
                        ? "Nouvelle action"
                        : "Centre d’activité"}
                </small>
                <strong>
                  {activePanel === "search"
                    ? "Où souhaitez-vous aller ?"
                    : activePanel === "help"
                      ? "Comment avancer"
                      : activePanel === "quick"
                        ? "Que souhaitez-vous faire ?"
                        : "Vos notifications"}
                </strong>
              </div>
              <button
                className="icon-button"
                type="button"
                aria-label="Fermer"
                onClick={() => setActivePanel(null)}
              >
                <X size={18} />
              </button>
            </div>

            {activePanel === "search" && (
              <>
                <label className="command-search">
                  <Search size={18} />
                  <span className="sr-only">Votre recherche</span>
                  <input
                    autoFocus
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Bien, contrat, paiement ou demande…"
                  />
                </label>
                <div className="command-results">
                  {results.map(({ href, icon: Icon, label, description }) => (
                    <button type="button" key={href} onClick={() => navigate(href)}>
                      <span>
                        <Icon size={18} />
                      </span>
                      <div>
                        <strong>{label}</strong>
                        <small>{description}</small>
                      </div>
                    </button>
                  ))}
                  {results.length === 0 && (
                    <p className="popover-empty">
                      Aucun raccourci ne correspond. Essayez un mot plus simple.
                    </p>
                  )}
                </div>
              </>
            )}

            {activePanel === "quick" && (
              <div className="command-results">
                {quickActions.map(({ href, icon: Icon, label, description }) => (
                  <button type="button" key={href} onClick={() => navigate(href)}>
                    <span>
                      <Icon size={18} />
                    </span>
                    <div>
                      <strong>{label}</strong>
                      <small>{description}</small>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {activePanel === "help" && (
              <div className="help-steps">
                <p>
                  Commencez par le tableau de bord : les actions importantes y sont classées
                  pour vous.
                </p>
                <ol>
                  <li>
                    <span>1</span>
                    <div>
                      <strong>{isTenant ? "Vérifiez votre prochaine échéance" : "Lisez la file d’attention"}</strong>
                      <small>Les urgences et échéances passent toujours en premier.</small>
                    </div>
                  </li>
                  <li>
                    <span>2</span>
                    <div>
                      <strong>{isTenant ? "Suivez vos demandes" : "Ouvrez une fiche détaillée"}</strong>
                      <small>Chaque changement reste visible dans sa chronologie.</small>
                    </div>
                  </li>
                  <li>
                    <span>3</span>
                    <div>
                      <strong>Demandez à l’assistant</strong>
                      <small>Il vous guide sans agir avant votre confirmation.</small>
                    </div>
                  </li>
                </ol>
                <Button onClick={() => navigate("/espace/assistant")} icon={<Sparkles size={16} />}>
                  Ouvrir l’assistant
                </Button>
              </div>
            )}

            {activePanel === "notifications" && (
              <div className="notification-empty">
                <span>
                  <Bell size={22} />
                </span>
                <strong>Vous êtes à jour</strong>
                <p>Les échéances, réponses et validations à consulter apparaîtront ici.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
