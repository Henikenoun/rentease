/**
 * Définition unique des chemins de l'application.
 *
 * Aucun composant ne compose d'URL à la main : un renommage de segment se fait
 * ici, et le typage signale immédiatement les appels devenus invalides.
 */
export const routes = {
  home: "/",
  login: "/connexion",
  privacy: "/confidentialite",

  workspace: {
    dashboard: "/espace/tableau-de-bord",
    buildings: "/espace/immeubles",
    building: (buildingId: string) => `/espace/immeubles/${buildingId}`,
    properties: "/espace/biens",
    property: (propertyId: string) => `/espace/biens/${propertyId}`,
    contracts: "/espace/contrats",
    newContract: "/espace/contrats/nouveau",
    contract: (leaseId: string) => `/espace/contrats/${leaseId}`,
    documents: "/espace/documents",
    payments: "/espace/paiements",
    claims: "/espace/reclamations",
    claim: (claimId: string) => `/espace/reclamations/${claimId}`,
    assistant: "/espace/assistant",
  },
} as const;
