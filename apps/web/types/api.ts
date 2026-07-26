export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ApiPerson {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role?: "MANAGER" | "TENANT";
  phone?: string | null;
  avatarUrl?: string | null;
}

export interface ApiMedia {
  id: string;
  kind: "IMAGE" | "DOCUMENT";
  source: "EXTERNAL_URL" | "MINIO";
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sortOrder: number;
  altText?: string | null;
  creditName?: string | null;
  creditUrl?: string | null;
  url?: string | null;
  thumbnailUrl?: string | null;
  createdAt: string;
}

export interface ApiBuilding {
  id: string;
  reference: string;
  name: string;
  description?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  postalCode?: string | null;
  countryCode: string;
  floors?: number | null;
  unitsCount?: number;
  occupiedUnits?: number;
  availableUnits?: number;
  openClaims?: number;
  monthlyRevenue?: string;
  currency?: string;
  amenities?: string[];
  properties?: ApiProperty[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiProperty {
  id: string;
  reference: string;
  name: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  postalCode?: string | null;
  countryCode: string;
  status: "AVAILABLE" | "OCCUPIED" | "MAINTENANCE" | "ARCHIVED";
  monthlyRent: string;
  currency: string;
  buildingId?: string | null;
  building?: Pick<
    ApiBuilding,
    "id" | "reference" | "name" | "addressLine1" | "city" | "floors"
  > | null;
  unitNumber?: string | null;
  floor?: number | null;
  propertyType?: string | null;
  areaSqm?: string | number | null;
  rooms?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  furnished?: boolean | null;
  description?: string | null;
  amenities?: string[];
  media?: ApiMedia[];
  coverMedia?: ApiMedia | null;
  activeLease?: Pick<ApiLease, "id" | "status" | "tenantId" | "startsAt" | "endsAt"> | null;
  leases?: Array<
    Pick<ApiLease, "id" | "status" | "tenantId" | "startsAt" | "endsAt"> & {
      tenant?: ApiPerson;
    }
  >;
  openClaimsCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApiLease {
  id: string;
  propertyId: string;
  tenantId: string;
  status: "DRAFT" | "ACTIVE" | "NOTICE" | "ENDED" | "CANCELLED" | "ARCHIVED";
  startsAt: string;
  endsAt?: string | null;
  monthlyRent: string;
  depositAmount: string;
  currency: string;
  noticeAt?: string | null;
  property: Pick<ApiProperty, "id" | "reference" | "name" | "city">;
  tenant: ApiPerson;
  documents?: ApiDocument[];
  signatureStatus?: ApiSignatureStatus | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiPayment {
  id: string;
  leaseId: string;
  amount: string;
  currency: string;
  status: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  method?: string | null;
  reference?: string | null;
  dueAt: string;
  paidAt?: string | null;
  lease: {
    id: string;
    tenantId: string;
    property: Pick<ApiProperty, "id" | "reference" | "name">;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ApiClaim {
  id: string;
  leaseId: string;
  tenantId: string;
  title: string;
  description: string;
  category?: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY";
  status: "OPEN" | "IN_PROGRESS" | "WAITING_TENANT" | "RESOLVED" | "CLOSED";
  aiStatus: string;
  aiProvider?: string | null;
  aiCategory?: string | null;
  aiSummary?: string | null;
  aiSuggestedPriority?: ApiClaim["priority"] | null;
  aiSuggestedReply?: string | null;
  aiRequiresEmergencyAction?: boolean | null;
  aiReviewDecision?: "ACCEPT" | "REJECT" | null;
  aiReviewedAt?: string | null;
  aiConfidence?: string | null;
  attachments?: unknown;
  revision?: number;
  assignedToId?: string | null;
  assignedTo?: ApiPerson | null;
  assigneeId?: string | null;
  assignee?: ApiPerson | null;
  scheduledAt?: string | null;
  dueAt?: string | null;
  responseDueAt?: string | null;
  resolutionDueAt?: string | null;
  firstRespondedAt?: string | null;
  lastActivityAt?: string | null;
  resolutionSummary?: string | null;
  resolutionConfirmedAt?: string | null;
  satisfactionRating?: number | null;
  source?: "PORTAL" | "ASSISTANT" | "MANAGER" | string;
  events?: ApiClaimEvent[];
  messages?: ApiClaimMessage[];
  resolvedAt?: string | null;
  lease: {
    id: string;
    property: Pick<ApiProperty, "id" | "reference" | "name">;
  };
  tenant: ApiPerson;
  createdAt: string;
  updatedAt: string;
}

export interface ApiClaimEvent {
  id: string;
  type: string;
  visibility?: "TENANT" | "INTERNAL";
  message?: string | null;
  metadata?: Record<string, unknown> | null;
  label?: string;
  description?: string | null;
  fromStatus?: ApiClaim["status"] | null;
  toStatus?: ApiClaim["status"] | null;
  actor?: ApiPerson | null;
  createdAt: string;
}

export interface ApiClaimMessage {
  id: string;
  body: string;
  visibility?: "SHARED" | "INTERNAL";
  author: ApiPerson;
  attachments?: ApiMedia[];
  createdAt: string;
}

export type ApiSignatureStatus =
  | "NOT_STARTED"
  | "DRAFT"
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "SENT"
  | "VIEWED"
  | "PARTIALLY_SIGNED"
  | "SIGNED"
  | "DECLINED"
  | "EXPIRED"
  | "VOIDED"
  | "CANCELLED"
  | "FAILED";

export interface ApiDocument {
  id: string;
  title: string;
  kind:
    | "LEASE"
    | "LEASE_CONTRACT"
    | "RECEIPT"
    | "INVENTORY"
    | "CERTIFICATE"
    | "INVOICE"
    | "OTHER"
    | string;
  version: number;
  status?: "DRAFT" | "READY" | "SENT" | "SIGNED" | "ARCHIVED" | string;
  mimeType?: string;
  sizeBytes?: number;
  createdAt: string;
  updatedAt?: string;
  downloadUrl?: string | null;
  previewUrl?: string | null;
  checksum?: string | null;
  signatureStatus?: ApiSignatureStatus | null;
  signedAt?: string | null;
  sourceFile?: {
    id: string;
    originalName: string;
    declaredMimeType: string;
    sizeBytes: number;
    sha256: string;
    status: string;
  } | null;
  signedFile?: {
    id: string;
    originalName: string;
    declaredMimeType: string;
    sizeBytes: number;
    sha256: string;
    status: string;
  } | null;
  signatureRequests?: Array<{
    id: string;
    provider: string;
    status:
      | "PENDING"
      | "IN_PROGRESS"
      | "COMPLETED"
      | "DECLINED"
      | "EXPIRED"
      | "CANCELLED"
      | "FAILED";
    expiresAt?: string | null;
    completedAt?: string | null;
    participants: Array<{
      id: string;
      userId: string;
      role: "MANAGER" | "TENANT";
      status: "PENDING" | "SIGNED" | "DECLINED";
      signedAt?: string | null;
    }>;
  }>;
  signers?: Array<{
    id: string;
    name: string;
    email?: string;
    status: ApiSignatureStatus;
    signedAt?: string | null;
  }>;
}

export interface ApiAssistantConversation {
  id: string;
  title?: string | null;
  status?: "OPEN" | "HANDED_OFF" | "CLOSED";
  createdAt: string;
  updatedAt: string;
  messages?: ApiAssistantMessage[];
}

export interface ApiAssistantMessage {
  id: string;
  role: "USER" | "ASSISTANT" | "SYSTEM";
  content: string;
  createdAt: string;
  citations?: Array<{
    type: "LEASE" | "CLAIM" | "DOCUMENT" | "PAYMENT" | "HELP";
    id: string;
    label: string;
  }> | null;
  actions?: Array<{
    type: "NAVIGATE";
    href: string;
    label: string;
  }> | null;
  action?: {
    type: "CREATE_CLAIM" | "OPEN_RESOURCE" | string;
    status: "PROPOSED" | "CONFIRMED" | "COMPLETED" | "CANCELLED";
    payload?: Record<string, unknown>;
  } | null;
}

export interface ManagerDashboardSummary {
  mode: "MANAGER";
  currency: string;
  properties: Partial<Record<ApiProperty["status"], number>>;
  liveLeases: number;
  occupancyRate: number;
  payments: {
    overdue: number;
    overdueAmount?: string;
    expectedThisMonth?: string;
    paidThisMonth: string;
    collectionRate?: number;
    series: Array<{
      month: string;
      currency: string;
      amount: string;
      expected?: string;
      collected?: string;
    }>;
    paidByProperty: Array<{
      propertyId: string;
      reference: string;
      name: string;
      currency: string;
      amount: string;
    }>;
  };
  claims: {
    open: number;
    emergency: number;
    byStatus: Record<ApiClaim["status"], number>;
    resolvedThisMonth?: number;
    medianResolutionHours?: number | null;
    slaBreaches?: number;
    satisfactionRate?: number | null;
  };
  expiringLeases?: Array<{
    id: string;
    propertyName: string;
    tenantName: string;
    endsAt: string;
  }>;
  recentActivity?: Array<{
    id: string;
    title: string;
    detail?: string;
    kind?: string;
    createdAt: string;
  }>;
  onboarding?: {
    hasBuilding: boolean;
    hasTenant: boolean;
    hasLease: boolean;
    hasPaymentSchedule: boolean;
  };
  generatedAt: string;
}

export interface TenantDashboardSummary {
  mode: "TENANT";
  lease: (Omit<ApiLease, "tenant"> & { tenant?: ApiPerson }) | null;
  payments: {
    pendingCount: number;
    pendingTotal: string;
    next: Pick<ApiPayment, "id" | "amount" | "currency" | "dueAt"> | null;
  };
  claims: {
    open: number;
  };
  generatedAt: string;
}

export type DashboardSummary = ManagerDashboardSummary | TenantDashboardSummary;

export interface ApiPublicListing {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  city: string;
  address?: string | null;
  propertyType?: string | null;
  monthlyRent: string;
  currency: string;
  areaSqm?: number | null;
  rooms?: number | null;
  floor?: number | null;
  availableAt?: string | null;
  amenities?: string[];
  media?: ApiMedia[];
}
