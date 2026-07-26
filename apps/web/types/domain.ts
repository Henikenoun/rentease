export type ThemeName = "aurore" | "minuit";

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "MANAGER" | "TENANT";
}

export interface Property {
  id: string;
  name: string;
  address: string;
  type?: string;
  reference?: string;
  rent: number;
  currency?: string;
  status: "occupé" | "disponible" | "maintenance" | "archivé";
  tenant?: string;
  score?: number;
  accent: string;
}

export interface Lease {
  id: string;
  property: string;
  tenant: string;
  startDate: string;
  endDate?: string;
  rent: number;
  deposit?: number;
  currency?: string;
  status: "actif" | "à renouveler" | "brouillon" | "terminé" | "annulé" | "archivé";
}

export interface Payment {
  id: string;
  tenant?: string;
  tenantId?: string;
  property: string;
  amount: number;
  currency?: string;
  dueDate: string;
  paidAt?: string;
  status: "payé" | "en attente" | "en retard" | "échoué" | "remboursé";
}

export interface Claim {
  id: string;
  title: string;
  property: string;
  tenant: string;
  createdAt: string;
  priority: "basse" | "moyenne" | "haute" | "urgente";
  status: "nouvelle" | "en cours" | "en attente" | "résolue" | "fermée";
  category: string;
}
