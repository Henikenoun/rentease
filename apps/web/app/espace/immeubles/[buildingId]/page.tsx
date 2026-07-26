import type { Metadata } from "next";
import { BuildingDetailView } from "@/components/workspace/views/building-detail-view";

export const metadata: Metadata = { title: "Détail de l’immeuble" };

export default async function BuildingPage({
  params,
}: {
  params: Promise<{ buildingId: string }>;
}) {
  const { buildingId } = await params;
  return <BuildingDetailView buildingId={buildingId} />;
}
