import type { Metadata } from "next";
import { ContractsView } from "@/components/workspace/views/contracts-view";

export const metadata: Metadata = { title: "Contrats" };

export default function ContractsPage() {
  return <ContractsView />;
}
