import type { Metadata } from "next";
import { LeaseWizard } from "@/components/contracts/lease-wizard";

export const metadata: Metadata = { title: "Nouveau contrat" };

export default function NewContractPage() {
  return <LeaseWizard />;
}
