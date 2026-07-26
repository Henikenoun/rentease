"use client";

import { MessageCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AssistantLauncher() {
  const pathname = usePathname();
  if (pathname === "/espace/assistant") return null;

  return (
    <Link className="assistant-launcher" href="/espace/assistant" aria-label="Ouvrir l’assistant RentEase">
      <span className="assistant-launcher__pulse" aria-hidden="true" />
      <span className="assistant-launcher__icon">
        <MessageCircle size={22} />
        <Sparkles size={11} />
      </span>
      <span className="assistant-launcher__copy">
        <strong>Besoin d’aide ?</strong>
        <small>Je vous guide</small>
      </span>
    </Link>
  );
}
