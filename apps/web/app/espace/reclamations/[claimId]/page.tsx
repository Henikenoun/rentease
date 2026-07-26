import type { Metadata } from "next";
import { ClaimDetailView } from "@/components/workspace/views/claim-detail-view";

export const metadata: Metadata = { title: "Détail de la demande" };

export default async function ClaimPage({
  params,
}: {
  params: Promise<{ claimId: string }>;
}) {
  const { claimId } = await params;
  return <ClaimDetailView claimId={claimId} />;
}
