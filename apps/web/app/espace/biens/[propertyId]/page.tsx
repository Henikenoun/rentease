import type { Metadata } from "next";
import { PropertyDetailView } from "@/components/workspace/views/property-detail-view";

export const metadata: Metadata = { title: "Détail du logement" };

export default async function PropertyPage({
  params,
}: {
  params: Promise<{ propertyId: string }>;
}) {
  const { propertyId } = await params;
  return <PropertyDetailView propertyId={propertyId} />;
}
