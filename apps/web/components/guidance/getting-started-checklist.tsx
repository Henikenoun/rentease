"use client";

import {
  ArrowRight,
  Building2,
  Check,
  FileCheck2,
  UserPlus,
  WalletCards,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Panel } from "@/components/ui/panel";
import type { ManagerDashboardSummary } from "@/types/api";

interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  href: string;
  complete: boolean;
  icon: typeof Building2;
}

export function GettingStartedChecklist({
  summary,
  userId,
}: {
  summary: ManagerDashboardSummary;
  userId: string;
}) {
  const storageKey = `rentease:getting-started:dismissed:${userId}`;
  const [dismissed, setDismissed] = useState(true);
  const activeProperties = Object.entries(summary.properties)
    .filter(([status]) => status !== "ARCHIVED")
    .reduce((total, [, count]) => total + (count ?? 0), 0);
  const onboarding = summary.onboarding;
  const hasPayments =
    Number(summary.payments.paidThisMonth) > 0 || summary.payments.series.length > 0;

  const items = useMemo<ChecklistItem[]>(
    () => [
      {
        id: "building",
        title: "Structurer votre premier immeuble",
        description: "Regroupez les logements par adresse et par étage.",
        href: "/espace/immeubles",
        complete: onboarding?.hasBuilding ?? activeProperties > 0,
        icon: Building2,
      },
      {
        id: "tenant",
        title: "Ajouter un locataire",
        description: "Préparez son accès et ses coordonnées.",
        href: "/espace/contrats/nouveau?etape=locataire",
        complete: onboarding?.hasTenant ?? summary.liveLeases > 0,
        icon: UserPlus,
      },
      {
        id: "lease",
        title: "Préparer le contrat",
        description: "Renseignez les dates, montants et validations attendues.",
        href: "/espace/contrats/nouveau",
        complete: onboarding?.hasLease ?? summary.liveLeases > 0,
        icon: FileCheck2,
      },
      {
        id: "payments",
        title: "Créer les premières échéances",
        description: "Le tableau de bord pourra alors suivre les encaissements.",
        href: "/espace/paiements",
        complete: onboarding?.hasPaymentSchedule ?? hasPayments,
        icon: WalletCards,
      },
    ],
    [activeProperties, hasPayments, onboarding, summary.liveLeases],
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setDismissed(window.localStorage.getItem(storageKey) === "true");
    });
    return () => window.cancelAnimationFrame(frame);
  }, [storageKey]);

  const completed = items.filter((item) => item.complete).length;
  if (dismissed || completed === items.length) return null;

  return (
    <Panel className="getting-started" elevated>
      <div className="getting-started__heading">
        <div>
          <span className="getting-started__eyebrow">Bien démarrer</span>
          <h2>Votre espace prend forme, étape par étape.</h2>
          <p>
            {completed} étape{completed > 1 ? "s" : ""} sur {items.length} terminée
            {completed > 1 ? "s" : ""}.
          </p>
        </div>
        <button
          className="icon-button"
          type="button"
          aria-label="Masquer la liste de démarrage"
          onClick={() => {
            window.localStorage.setItem(storageKey, "true");
            setDismissed(true);
          }}
        >
          <X size={18} />
        </button>
      </div>
      <span className="getting-started__progress" aria-hidden="true">
        <i style={{ width: `${(completed / items.length) * 100}%` }} />
      </span>
      <div className="getting-started__items">
        {items.map(({ id, title, description, href, complete, icon: Icon }) => (
          <Link className={complete ? "is-complete" : ""} href={href} key={id}>
            <span className="getting-started__check">
              {complete ? <Check size={16} /> : <Icon size={17} />}
            </span>
            <span>
              <strong>{title}</strong>
              <small>{description}</small>
            </span>
            <ArrowRight size={16} />
          </Link>
        ))}
      </div>
    </Panel>
  );
}
