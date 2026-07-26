import type { Metadata } from "next";
import { MarketingHeader } from "@/components/marketing/marketing-header";
import { Hero } from "@/components/marketing/hero";
import { MarketingSections } from "@/components/marketing/marketing-sections";
import { MarketingFooter } from "@/components/marketing/marketing-footer";

export const metadata: Metadata = {
  title: "La gestion locative enfin humaine",
  description:
    "RentEase transforme chaque étape de la gestion locative en une expérience claire, traçable et rassurante.",
};

export default function HomePage() {
  return (
    <div className="marketing-page">
      <MarketingHeader />
      <main id="contenu-principal">
        <Hero />
        <MarketingSections />
      </main>
      <MarketingFooter />
    </div>
  );
}
