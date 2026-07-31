"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

/**
 * La préférence système est un système externe : `useSyncExternalStore` la lit
 * sans effet ni rendu en cascade, et suit les changements en direct si
 * l'utilisateur modifie son réglage pendant la session.
 */
function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    // Au rendu serveur, on suppose l'animation autorisée : le client corrige
    // immédiatement à l'hydratation si la préférence est active.
    () => false,
  );
}
