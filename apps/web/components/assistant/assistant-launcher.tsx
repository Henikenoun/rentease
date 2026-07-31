"use client";

import { ExternalLink, MessageCircle, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AssistantChat } from "@/components/assistant/assistant-chat";
import { routes } from "@/lib/routes";

/**
 * Ouvre l'assistant dans un panneau, sans quitter la page en cours : le
 * gestionnaire garde son tableau ou son dossier sous les yeux pendant
 * l'échange. La conversation reste celle de `AssistantChat` — aucune logique
 * n'est dupliquée, seule la mise en page est resserrée par CSS.
 */
export function AssistantLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    panelRef.current?.focus();
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Le focus revient au déclencheur à la fermeture, pour ne pas perdre le fil
  // de la navigation au clavier.
  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  // Sur la page dédiée, le lanceur n'aurait rien à ouvrir.
  if (pathname === routes.workspace.assistant) return null;

  return (
    <>
      <button
        className="assistant-launcher"
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span className="assistant-launcher__icon">
          <MessageCircle size={17} aria-hidden="true" />
          <Sparkles size={10} aria-hidden="true" />
        </span>
        <span className="assistant-launcher__copy">
          <strong>Besoin d’aide ?</strong>
        </span>
      </button>

      {open && (
        <div className="assistant-panel-layer">
          <button
            className="assistant-panel__scrim"
            type="button"
            aria-label="Fermer l’assistant"
            onClick={close}
          />
          <div
            className="assistant-panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Assistant RentEase"
            tabIndex={-1}
          >
            <header className="assistant-panel__head">
              <span className="assistant-panel__title">
                <MessageCircle size={15} aria-hidden="true" />
                Assistant RentEase
              </span>
              <Link
                className="assistant-panel__expand"
                href={routes.workspace.assistant}
                onClick={() => setOpen(false)}
              >
                <ExternalLink size={13} aria-hidden="true" />
                Pleine page
              </Link>
              <button
                className="assistant-panel__close"
                type="button"
                aria-label="Fermer l’assistant"
                onClick={close}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </header>

            <div className="assistant-panel__body">
              <AssistantChat />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
