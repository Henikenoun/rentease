import type { Metadata } from "next";
import { BuildingsView } from "@/components/workspace/views/buildings-view";

export const metadata: Metadata = { title: "Immeubles & étages" };

export default function BuildingsPage() {
  return <BuildingsView />;
}
