import type { Metadata } from "next";
import { ContractDetailView } from "@/components/workspace/views/contract-detail-view";

export const metadata: Metadata = { title: "Détail du contrat" };

export default async function ContractPage({
  params,
}: {
  params: Promise<{ leaseId: string }>;
}) {
  const { leaseId } = await params;
  return <ContractDetailView leaseId={leaseId} />;
}
