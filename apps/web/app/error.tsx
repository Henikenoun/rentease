"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="offline-page" id="contenu-principal">
      <span className="offline-page__icon offline-page__icon--error">
        <AlertCircle size={30} />
      </span>
      <h1>Quelque chose nous a échappé.</h1>
      <p>Votre travail est conservé. Relancez cette vue pour reprendre sereinement.</p>
      <Button icon={<RefreshCw size={16} />} onClick={reset}>
        Réessayer
      </Button>
    </main>
  );
}
