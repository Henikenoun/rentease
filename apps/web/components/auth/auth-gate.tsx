"use client";

import { KeyRound } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/providers/auth-provider";

export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { refresh } = useAuth();
  const [ready, setReady] = useState(false);
  const initialPathname = useRef(pathname);

  useEffect(() => {
    let active = true;

    void refresh().then((user) => {
      if (!active) {
        return;
      }
      if (!user) {
        const returnPath = initialPathname.current.startsWith("/espace")
          ? initialPathname.current
          : "/espace/tableau-de-bord";
        router.replace(`/connexion?retour=${encodeURIComponent(returnPath)}`);
        return;
      }

      setReady(true);
    });

    return () => {
      active = false;
    };
  }, [refresh, router]);

  if (!ready) {
    return (
      <main className="auth-gate-loading" aria-live="polite" aria-busy="true">
        <span className="auth-gate-loading__shield">
          <KeyRound size={24} />
        </span>
        <span>Ouverture de votre espace…</span>
      </main>
    );
  }

  return children;
}
