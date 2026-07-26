"use client";

import { CalendarDays, Sparkles } from "lucide-react";
import Link from "next/link";
import {
  AuthenticatedManagerDashboard,
  AuthenticatedTenantDashboard,
} from "@/components/dashboard/authenticated-dashboard";
import { PageHeader } from "@/components/workspace/page-header";
import { ResourceEmpty, ResourceState } from "@/components/workspace/resource-state";
import { useApiResource } from "@/hooks/use-api-resource";
import { useAuth } from "@/providers/auth-provider";
import type { DashboardSummary } from "@/types/api";

export function DashboardOverview() {
  const { user } = useAuth();
  const summaryResource = useApiResource<DashboardSummary>("/dashboard/summary");
  const summary = summaryResource.data;
  const isTenant = user?.role === "TENANT";
  const today = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <div className="dashboard">
      <PageHeader
        eyebrow={today}
        title={user?.firstName ? `Bonjour ${user.firstName}.` : "Bonjour."}
        description={
          isTenant
            ? "Votre logement, vos échéances et vos demandes réunis au même endroit."
            : "Commencez par ce qui demande votre attention, puis explorez vos résultats."
        }
        actions={
          isTenant ? (
            <Link className="button button--primary" href="/espace/assistant">
              <Sparkles size={16} /> Demander de l’aide
            </Link>
          ) : (
            <Link className="button button--secondary" href="/espace/contrats">
              <CalendarDays size={16} /> Voir les échéances
            </Link>
          )
        }
      />

      {summaryResource.status !== "success" ? (
        <ResourceState
          status={summaryResource.status}
          error={summaryResource.error}
          onRetry={summaryResource.reload}
          label="votre tableau de bord"
        />
      ) : summary?.mode === "MANAGER" && !isTenant ? (
        <AuthenticatedManagerDashboard summary={summary} />
      ) : summary?.mode === "TENANT" && isTenant ? (
        <AuthenticatedTenantDashboard summary={summary} />
      ) : (
        <ResourceEmpty
          title="Votre tableau de bord se prépare"
          description="Actualisez la page dans un instant. Si le problème persiste, contactez votre gestionnaire."
        />
      )}
    </div>
  );
}
