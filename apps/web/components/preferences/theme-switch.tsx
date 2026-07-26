"use client";

import { MoonStar, Sunrise } from "lucide-react";
import { usePreferences } from "@/providers/preferences-provider";

export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = usePreferences();

  return (
    <div className="preference-control" aria-label="Apparence">
      {!compact && <span className="preference-control__label">Apparence</span>}
      <div className="segmented" role="group" aria-label="Choisir l’apparence">
        <button
          className="segmented__item"
          type="button"
          aria-label="Apparence claire"
          aria-pressed={theme === "aurore"}
          onClick={() => setTheme("aurore")}
        >
          <Sunrise size={15} aria-hidden="true" />
          {!compact && <span>Clair</span>}
        </button>
        <button
          className="segmented__item"
          type="button"
          aria-label="Apparence sombre"
          aria-pressed={theme === "minuit"}
          onClick={() => setTheme("minuit")}
        >
          <MoonStar size={15} aria-hidden="true" />
          {!compact && <span>Sombre</span>}
        </button>
      </div>
    </div>
  );
}
