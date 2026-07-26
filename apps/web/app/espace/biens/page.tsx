import type { Metadata } from "next";
import { PropertiesView } from "@/components/workspace/views/properties-view";

export const metadata: Metadata = { title: "Mes biens" };

export default function PropertiesPage() {
  return <PropertiesView />;
}
