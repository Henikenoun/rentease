import type { Metadata } from "next";
import { ClaimsView } from "@/components/workspace/views/claims-view";

export const metadata: Metadata = { title: "Réclamations" };

export default function ClaimsPage() {
  return <ClaimsView />;
}
