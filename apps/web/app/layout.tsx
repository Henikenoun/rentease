import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "@/providers/app-providers";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  applicationName: "RentEase",
  title: {
    default: "RentEase — La gestion locative enfin humaine",
    template: "%s · RentEase",
  },
  description:
    "Pilotez vos biens, contrats, paiements et réclamations dans une expérience claire, humaine et augmentée par l’IA.",
  keywords: [
    "gestion locative",
    "immobilier",
    "Tunisie",
    "assistant locatif",
  ],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
  openGraph: {
    type: "website",
    locale: "fr_TN",
    siteName: "RentEase",
    title: "RentEase — La gestion locative enfin humaine",
    description:
    "Logements, contrats, paiements et interventions dans une expérience pensée pour les gestionnaires et leurs locataires.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f2e8" },
    { media: "(prefers-color-scheme: dark)", color: "#071d22" },
  ],
};

const preferenceBootstrap = `
  (() => {
    try {
      const root = document.documentElement;
      const theme = localStorage.getItem("rentease:theme");
      root.dataset.theme = theme === "minuit" ? "minuit" : "aurore";
      root.style.colorScheme = root.dataset.theme === "minuit" ? "dark" : "light";
    } catch {}
  })();
`;

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="fr"
      data-theme="aurore"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: preferenceBootstrap }} />
      </head>
      <body>
        <a className="skip-link" href="#contenu-principal">
          Aller au contenu
        </a>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
