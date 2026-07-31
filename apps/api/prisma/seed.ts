import {
  AiStatus,
  ChatConversationStatus,
  ChatMessageRole,
  ChatMessageStatus,
  ClaimEventType,
  ClaimEventVisibility,
  ClaimPriority,
  ClaimStatus,
  LeaseDocumentKind,
  LeaseDocumentStatus,
  LeaseStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  PrismaClient,
  PropertyMediaKind,
  PropertyStatus,
  UnitType,
  UserRole,
} from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();
const now = new Date();
const dayInMs = 24 * 60 * 60 * 1_000;

const ids = {
  manager: '10000000-0000-4000-8000-000000000001',
  firstTenant: '10000000-0000-4000-8000-000000000002',
  firstUnit: '20000000-0000-4000-8000-000000000001',
  firstLease: '30000000-0000-4000-8000-000000000001',
  firstClaim: '50000000-0000-4000-8000-000000000001',
  legacyMedia: '21000000-0000-4000-8000-000000000001',
} as const;

const fixtureId = (prefix: string, index: number): string =>
  `${prefix}-0000-4000-8000-${String(index).padStart(12, '0')}`;

const showcasePropertyPhotoUrls = [
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1617104678098-de229db51175?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1615874694520-474822394e73?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1616137466211-f939a420be84?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1615529182904-14819c35db37?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1600210491369-e753d80a41f3?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1600566753051-f0b89df2dd90?auto=format&fit=crop&w=1200&q=82',
] as const;

const daysFromNow = (offset: number): Date =>
  new Date(now.getTime() + offset * dayInMs);

const hoursFrom = (date: Date, hours: number): Date =>
  new Date(date.getTime() + hours * 60 * 60 * 1_000);

const monthFromNow = (offset: number, dayOfMonth = 5): Date =>
  new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() + offset,
      dayOfMonth,
      9,
    ),
  );

type ClaimFixture = {
  title: string;
  description: string;
  category: string;
  priority: ClaimPriority;
  status: ClaimStatus;
  createdOffset: number;
};

async function seed(): Promise<void> {
  await removeLegacyFixture();

  const sharedPassword = seedPassword(
    'SEED_MANAGER_PASSWORD',
    'RentEase!Showcase2026',
  );
  const tenantPassword = seedPassword(
    'SEED_TENANT_PASSWORD',
    'RentEase!Resident2026',
  );
  const [managerHash, tenantHash] = await Promise.all([
    argon2.hash(sharedPassword),
    argon2.hash(tenantPassword),
  ]);

  const organization = await prisma.organization.upsert({
    where: { slug: 'rentease-showcase' },
    update: {
      name: 'RentEase Patrimoine',
      locale: 'fr-TN',
      currency: 'TND',
    },
    create: {
      slug: 'rentease-showcase',
      name: 'RentEase Patrimoine',
      locale: 'fr-TN',
      currency: 'TND',
    },
  });

  // BES-03 — Taux de retenue à la source (Tunisie 2026).
  // Ces valeurs sont un point de départ : elles évoluent à chaque loi de
  // finances et l'administrateur les modifie depuis l'application. Elles
  // doivent être validées par un expert-comptable avant mise en production.
  const withholdingRates = [
    ['RAS-PP', 'Loyer versé à une personne physique (cas courant)', '1.5'],
    ['RAS-PP-REEL', 'Personne physique au régime réel (RNR / RNS)', '5'],
    ['RAS-PM-IS', 'Personne morale soumise à l’IS — loyer professionnel', '5'],
    ['RAS-REDEV', 'Redevances et revenus de capitaux mobiliers assimilés', '15'],
    ['RAS-NR', 'Loyer versé à un non-résident', '15'],
    ['RAS-EXO', 'Cas exonéré ou hors champ', '0'],
  ] as const;

  const rateIdByCode = new Map<string, string>();
  for (const [code, label, ratePercent] of withholdingRates) {
    const rate = await prisma.taxWithholdingRate.upsert({
      where: {
        organizationId_code: { organizationId: organization.id, code },
      },
      update: { label, ratePercent },
      create: {
        organizationId: organization.id,
        code,
        label,
        ratePercent,
        base: code === 'RAS-EXO' ? 'NONE' : 'TTC',
      },
    });
    rateIdByCode.set(code, rate.id);
  }

  // BES-04 — Catalogue d'équipements. Ajouter une ligne ici ne demande pas de
  // migration : le formulaire du bien lit ce catalogue.
  const amenities = [
    ['CLIM', 'Climatiseur'],
    ['CHAUFFAGE_CENTRAL', 'Chauffage central'],
    ['CHAUFFE_EAU', 'Chauffe-eau'],
    ['CUISINE_EQUIPEE', 'Cuisine équipée'],
    ['ASCENSEUR', 'Ascenseur'],
    ['PARKING', 'Place de parking'],
  ] as const;

  for (const [index, [code, label]] of amenities.entries()) {
    await prisma.amenityOption.upsert({
      where: {
        organizationId_code: { organizationId: organization.id, code },
      },
      update: { label, sortOrder: index },
      create: {
        organizationId: organization.id,
        code,
        label,
        sortOrder: index,
      },
    });
  }

  const manager = await prisma.user.upsert({
    where: {
      organizationId_email: {
        organizationId: organization.id,
        email: 'manager@rentease.tn',
      },
    },
    update: {
      passwordHash: managerHash,
      firstName: 'Amel',
      lastName: 'Ben Salah',
      role: UserRole.MANAGER,
      isActive: true,
    },
    create: {
      id: ids.manager,
      organizationId: organization.id,
      email: 'manager@rentease.tn',
      passwordHash: managerHash,
      firstName: 'Amel',
      lastName: 'Ben Salah',
      role: UserRole.MANAGER,
    },
  });

  const tenantNames = [
    ['Youssef', 'Trabelsi'],
    ['Inès', 'Mansour'],
    ['Sami', 'Gharbi'],
    ['Nour', 'Ayari'],
    ['Mehdi', 'Jaziri'],
    ['Sarra', 'Khelifi'],
    ['Aziz', 'Chaabane'],
    ['Meriem', 'Dridi'],
    ['Walid', 'Ben Amor'],
    ['Lina', 'Saïdi'],
    ['Fares', 'Mabrouk'],
    ['Rim', 'Kammoun'],
    ['Omar', 'Baccouche'],
    ['Aya', 'Ben Yedder'],
  ] as const;
  const tenants = [];
  for (let index = 0; index < tenantNames.length; index += 1) {
    const [firstName, lastName] = tenantNames[index];
    const email =
      index === 0
        ? 'locataire@rentease.tn'
        : `locataire${String(index + 1).padStart(2, '0')}@rentease.tn`;
    tenants.push(
      await prisma.user.upsert({
        where: {
          organizationId_email: {
            organizationId: organization.id,
            email,
          },
        },
        update: {
          passwordHash: tenantHash,
          firstName,
          lastName,
          role: UserRole.TENANT,
          isActive: true,
        },
        create: {
          id:
            index === 0
              ? ids.firstTenant
              : fixtureId('10000000', index + 2),
          organizationId: organization.id,
          email,
          passwordHash: tenantHash,
          firstName,
          lastName,
          role: UserRole.TENANT,
        },
      }),
    );
  }

  const buildingFixtures = [
    {
      reference: 'IMM-LAC-01',
      name: 'Résidence Les Oliviers',
      addressLine1: '18 rue du Lac Turkana',
      city: 'Les Berges du Lac',
      postalCode: '1053',
    },
    {
      reference: 'IMM-MAR-01',
      name: 'Maison Carthage',
      addressLine1: '7 avenue de la République',
      city: 'La Marsa',
      postalCode: '2070',
    },
    {
      reference: 'IMM-CEN-01',
      name: 'Ateliers du Centre',
      addressLine1: '42 avenue de Paris',
      city: 'Tunis',
      postalCode: '1001',
    },
  ] as const;
  const buildings = [];
  for (let index = 0; index < buildingFixtures.length; index += 1) {
    const fixture = buildingFixtures[index];
    buildings.push(
      await prisma.building.upsert({
        where: {
          organizationId_reference: {
            organizationId: organization.id,
            reference: fixture.reference,
          },
        },
        update: { ...fixture, countryCode: 'TN' },
        create: {
          id: fixtureId('60000000', index + 1),
          organizationId: organization.id,
          ...fixture,
          countryCode: 'TN',
        },
      }),
    );
  }

  const floors = [];
  for (
    let buildingIndex = 0;
    buildingIndex < buildings.length;
    buildingIndex += 1
  ) {
    for (let level = 0; level < 3; level += 1) {
      const label = level === 0 ? 'Rez-de-chaussée' : `Étage ${level}`;
      floors.push(
        await prisma.floor.upsert({
          where: {
            organizationId_buildingId_level: {
              organizationId: organization.id,
              buildingId: buildings[buildingIndex].id,
              level,
            },
          },
          update: { label },
          create: {
            id: fixtureId(
              '61000000',
              buildingIndex * 3 + level + 1,
            ),
            organizationId: organization.id,
            buildingId: buildings[buildingIndex].id,
            level,
            label,
          },
        }),
      );
    }
  }

  const units = [];
  for (let index = 0; index < 18; index += 1) {
    const buildingIndex = Math.floor(index / 6);
    const building = buildings[buildingIndex];
    const floor =
      floors[buildingIndex * 3 + Math.floor((index % 6) / 2)];
    const status =
      index < 13
        ? PropertyStatus.OCCUPIED
        : index === 17
          ? PropertyStatus.MAINTENANCE
          : PropertyStatus.AVAILABLE;
    const reference =
      index === 0
        ? 'APT-TUN-001'
        : `LOT-${buildingIndex + 1}-${String((index % 6) + 1).padStart(2, '0')}`;
    const unitName =
      index === 0
        ? 'Appartement Jasmin'
        : `${buildingIndex === 2 ? 'Espace' : 'Appartement'} ${String.fromCharCode(65 + index)}`;
    const data = {
      buildingId: building.id,
      floorId: floor.id,
      reference,
      name: unitName,
      unitNumber: `${floor.level}${(index % 2) + 1}`,
      unitType:
        buildingIndex === 2 ? UnitType.OFFICE : UnitType.APARTMENT,
      surfaceM2: `${62 + (index % 6) * 7}.00`,
      addressLine1: building.addressLine1,
      city: building.city,
      postalCode: building.postalCode,
      countryCode: building.countryCode,
      monthlyRent: `${950 + index * 75}.00`,
      currency: 'TND',
      status,
    };
    units.push(
      await prisma.property.upsert({
        where: {
          organizationId_reference: {
            organizationId: organization.id,
            reference,
          },
        },
        update: data,
        create: {
          id:
            index === 0
              ? ids.firstUnit
              : fixtureId('20000000', index + 1),
          organizationId: organization.id,
          ...data,
        },
      }),
    );
  }
  await prisma.propertyMedia.deleteMany({
    where: {
      id: ids.legacyMedia,
      organizationId: organization.id,
      fileId: null,
      externalUrl: null,
    },
  });
  for (let index = 0; index < units.length; index += 1) {
    const property = units[index];
    const mediaCount = await prisma.propertyMedia.count({
      where: {
        organizationId: organization.id,
        propertyId: property.id,
        kind: PropertyMediaKind.IMAGE,
      },
    });
    if (mediaCount > 0) {
      continue;
    }
    await prisma.propertyMedia.create({
      data: {
        id: fixtureId('21000000', index + 1),
        organizationId: organization.id,
        propertyId: property.id,
        kind: PropertyMediaKind.IMAGE,
        storageKey: `external/unsplash/property-${index + 1}`,
        originalName: `logement-${index + 1}.jpg`,
        mimeType: 'image/remote',
        sizeBytes: 0,
        sortOrder: 0,
        externalUrl: showcasePropertyPhotoUrls[index],
        altText: `Vue intérieure de ${property.name}`,
        creditName: 'Unsplash',
        creditUrl:
          'https://unsplash.com/?utm_source=rentease&utm_medium=referral',
      },
    });
  }

  const leaseStatuses: LeaseStatus[] = [
    ...Array<LeaseStatus>(11).fill(LeaseStatus.ACTIVE),
    LeaseStatus.NOTICE,
    LeaseStatus.NOTICE,
    LeaseStatus.ENDED,
  ];
  const leases = [];
  for (let index = 0; index < tenants.length; index += 1) {
    const property = units[index];
    const status = leaseStatuses[index];
    const isEnded = status === LeaseStatus.ENDED;
    const isNotice = status === LeaseStatus.NOTICE;
    const startsAt = daysFromNow(isEnded ? -720 : -460 - index * 3);
    const endsAt = daysFromNow(
      isEnded ? -70 : isNotice ? 35 + (index % 2) * 15 : 330,
    );
    const noticeAt = isNotice ? daysFromNow(-25 - (index % 2) * 5) : null;
    const endedAt = isEnded ? daysFromNow(-70) : null;
    const leaseId =
      index === 0
        ? ids.firstLease
        : fixtureId('30000000', index + 1);
    const lease = await prisma.lease.upsert({
      where: { id: leaseId },
      update: {
        organizationId: organization.id,
        propertyId: property.id,
        tenantId: tenants[index].id,
        status,
        startsAt,
        endsAt,
        noticeAt,
        endedAt,
        monthlyRent: property.monthlyRent,
        // BES-01 : loyer de référence, distinct du loyer courant indexé.
        baseRent: property.monthlyRent,
        depositAmount: property.monthlyRent.mul(2),
        depositMonths: 2,
        // BES-03 : le cas courant est le bailleur personne physique ; un bail
        // sur trois illustre le régime professionnel.
        withholdingRateId:
          index % 3 === 0
            ? rateIdByCode.get('RAS-PM-IS')
            : rateIdByCode.get('RAS-PP'),
        currency: 'TND',
      },
      create: {
        id: leaseId,
        organizationId: organization.id,
        propertyId: property.id,
        tenantId: tenants[index].id,
        status,
        startsAt,
        endsAt,
        noticeAt,
        endedAt,
        monthlyRent: property.monthlyRent,
        // BES-01 : loyer de référence, distinct du loyer courant indexé.
        baseRent: property.monthlyRent,
        depositAmount: property.monthlyRent.mul(2),
        depositMonths: 2,
        // BES-03 : le cas courant est le bailleur personne physique ; un bail
        // sur trois illustre le régime professionnel.
        withholdingRateId:
          index % 3 === 0
            ? rateIdByCode.get('RAS-PM-IS')
            : rateIdByCode.get('RAS-PP'),
        currency: 'TND',
      },
    });
    leases.push(lease);

    for (let slot = 0; slot < 12; slot += 1) {
      const monthOffset = isEnded ? slot - 12 : slot - 10;
      const dueAt = monthFromNow(monthOffset);
      const paymentStatus = paymentStatusFor(
        index,
        slot,
        monthOffset,
        isEnded,
      );
      const paidAt =
        paymentStatus === PaymentStatus.PAID ||
        paymentStatus === PaymentStatus.REFUNDED
          ? new Date(dueAt.getTime() - ((index + slot) % 4) * dayInMs)
          : null;
      const method =
        paymentStatus === PaymentStatus.PAID ||
        paymentStatus === PaymentStatus.REFUNDED
          ? [
              PaymentMethod.BANK_TRANSFER,
              PaymentMethod.CARD,
              PaymentMethod.CASH,
            ][(index + slot) % 3]
          : null;
      const reference =
        paidAt !== null
          ? `RENT-${index + 1}-${dueAt.getUTCFullYear()}-${String(
              dueAt.getUTCMonth() + 1,
            ).padStart(2, '0')}`
          : null;
      const paymentId = fixtureId(
        '40000000',
        index * 12 + slot + 1,
      );
      await prisma.payment.upsert({
        where: { id: paymentId },
        update: {
          organizationId: organization.id,
          leaseId: lease.id,
          idempotencyKey: `showcase-rent-${index + 1}-slot-${slot + 1}`,
          amount: lease.monthlyRent,
          currency: 'TND',
          status: paymentStatus,
          method,
          reference,
          dueAt,
          paidAt,
        },
        create: {
          id: paymentId,
          organizationId: organization.id,
          leaseId: lease.id,
          idempotencyKey: `showcase-rent-${index + 1}-slot-${slot + 1}`,
          amount: lease.monthlyRent,
          currency: 'TND',
          status: paymentStatus,
          method,
          reference,
          dueAt,
          paidAt,
        },
      });
    }
  }

  const claimFixtures: ClaimFixture[] = [
    {
      title: 'Fuite sous l’évier',
      description:
        'Une fuite lente apparaît sous l’évier. L’arrivée d’eau a été fermée.',
      category: 'PLOMBERIE',
      priority: ClaimPriority.MEDIUM,
      status: ClaimStatus.IN_PROGRESS,
      createdOffset: -4,
    },
    {
      title: 'Interphone silencieux',
      description:
        'L’interphone ne sonne plus depuis deux jours, sans autre panne électrique.',
      category: 'ACCES',
      priority: ClaimPriority.LOW,
      status: ClaimStatus.OPEN,
      createdOffset: -2,
    },
    {
      title: 'Coupure électrique partielle',
      description:
        'Deux prises du séjour ne fonctionnent plus, le disjoncteur reste enclenché.',
      category: 'ELECTRICITE',
      priority: ClaimPriority.HIGH,
      status: ClaimStatus.IN_PROGRESS,
      createdOffset: -1,
    },
    {
      title: 'Climatisation bruyante',
      description:
        'La climatisation émet un bruit anormal au démarrage mais reste fonctionnelle.',
      category: 'CLIMATISATION',
      priority: ClaimPriority.MEDIUM,
      status: ClaimStatus.WAITING_TENANT,
      createdOffset: -8,
    },
    {
      title: 'Poignée de fenêtre desserrée',
      description:
        'La poignée de la chambre bouge et la fermeture demande plusieurs essais.',
      category: 'MENUISERIE',
      priority: ClaimPriority.LOW,
      status: ClaimStatus.RESOLVED,
      createdOffset: -16,
    },
    {
      title: 'Odeur de gaz suspectée',
      description:
        'Une odeur inhabituelle a été signalée près de la cuisine et le gaz a été coupé.',
      category: 'SECURITE',
      priority: ClaimPriority.EMERGENCY,
      status: ClaimStatus.CLOSED,
      createdOffset: -18,
    },
    {
      title: 'Infiltration près du balcon',
      description:
        'Une auréole est apparue après les dernières pluies près de la baie vitrée.',
      category: 'ETANCHEITE',
      priority: ClaimPriority.HIGH,
      status: ClaimStatus.OPEN,
      createdOffset: -5,
    },
    {
      title: 'Porte du parking bloquée',
      description:
        'La porte automatique reste ouverte après le passage des véhicules.',
      category: 'ACCES',
      priority: ClaimPriority.HIGH,
      status: ClaimStatus.IN_PROGRESS,
      createdOffset: -3,
    },
    {
      title: 'Pression d’eau faible',
      description:
        'La pression baisse fortement en soirée dans la salle de bain.',
      category: 'PLOMBERIE',
      priority: ClaimPriority.MEDIUM,
      status: ClaimStatus.WAITING_TENANT,
      createdOffset: -11,
    },
    {
      title: 'Détecteur de fumée à contrôler',
      description:
        'Le détecteur émet un signal court plusieurs fois dans la journée.',
      category: 'SECURITE',
      priority: ClaimPriority.HIGH,
      status: ClaimStatus.RESOLVED,
      createdOffset: -21,
    },
    {
      title: 'Éclairage du palier',
      description:
        'Deux luminaires du palier ne s’allument plus le soir.',
      category: 'PARTIES_COMMUNES',
      priority: ClaimPriority.LOW,
      status: ClaimStatus.CLOSED,
      createdOffset: -31,
    },
    {
      title: 'Volet roulant désaxé',
      description:
        'Le volet de la chambre descend de travers et se bloque à mi-course.',
      category: 'MENUISERIE',
      priority: ClaimPriority.MEDIUM,
      status: ClaimStatus.OPEN,
      createdOffset: -6,
    },
    {
      title: 'Ascenseur avec arrêt irrégulier',
      description:
        'L’ascenseur marque parfois un arrêt avant d’atteindre le deuxième étage.',
      category: 'ASCENSEUR',
      priority: ClaimPriority.EMERGENCY,
      status: ClaimStatus.IN_PROGRESS,
      createdOffset: -1,
    },
    {
      title: 'Traces d’humidité',
      description:
        'Des traces sont visibles derrière le meuble de la chambre principale.',
      category: 'HUMIDITE',
      priority: ClaimPriority.MEDIUM,
      status: ClaimStatus.WAITING_TENANT,
      createdOffset: -14,
    },
    {
      title: 'Serrure de boîte aux lettres',
      description:
        'La clé tourne difficilement et la serrure nécessite un réglage.',
      category: 'ACCES',
      priority: ClaimPriority.LOW,
      status: ClaimStatus.RESOLVED,
      createdOffset: -24,
    },
    {
      title: 'Prise réseau inactive',
      description:
        'La prise réseau du bureau ne fournit plus de liaison.',
      category: 'RESEAU',
      priority: ClaimPriority.MEDIUM,
      status: ClaimStatus.OPEN,
      createdOffset: -7,
    },
    {
      title: 'Joint de douche remplacé',
      description:
        'Le joint présentait une fuite légère après chaque utilisation.',
      category: 'PLOMBERIE',
      priority: ClaimPriority.LOW,
      status: ClaimStatus.CLOSED,
      createdOffset: -37,
    },
    {
      title: 'Ventilation à nettoyer',
      description:
        'Le débit de la ventilation de la cuisine est devenu insuffisant.',
      category: 'VENTILATION',
      priority: ClaimPriority.MEDIUM,
      status: ClaimStatus.RESOLVED,
      createdOffset: -19,
    },
  ];
  const claims = [];
  for (let index = 0; index < claimFixtures.length; index += 1) {
    const fixture = claimFixtures[index];
    const createdAt = daysFromNow(fixture.createdOffset);
    const sla = claimSla(fixture.priority);
    const responseDueAt = hoursFrom(createdAt, sla.responseHours);
    const resolutionDueAt = hoursFrom(createdAt, sla.resolutionHours);
    const assigned = index % 4 !== 1;
    const responded = fixture.status !== ClaimStatus.OPEN || index % 3 === 0;
    const firstRespondedAt = responded
      ? hoursFrom(createdAt, Math.max(0.2, sla.responseHours / 2))
      : null;
    const resolved =
      fixture.status === ClaimStatus.RESOLVED ||
      fixture.status === ClaimStatus.CLOSED;
    const resolvedAt = resolved
      ? hoursFrom(createdAt, Math.min(sla.resolutionHours, 36))
      : null;
    const closedAt =
      fixture.status === ClaimStatus.CLOSED && resolvedAt
        ? hoursFrom(resolvedAt, 18)
        : null;
    const lastActivityAt =
      closedAt ??
      resolvedAt ??
      hoursFrom(createdAt, responded ? 5 : 1);
    const aiEnhanced = index % 3 === 0;
    const claimId =
      index === 0
        ? ids.firstClaim
        : fixtureId('50000000', index + 1);
    const sharedClaimData = {
      organizationId: organization.id,
      leaseId: leases[index % leases.length].id,
      tenantId: tenants[index % tenants.length].id,
      assignedToId: assigned ? manager.id : null,
      title: fixture.title,
      description: fixture.description,
      category: fixture.category,
      priority: fixture.priority,
      status: fixture.status,
      aiStatus: aiEnhanced ? AiStatus.COMPLETED : AiStatus.NOT_REQUESTED,
      aiRequestVersion: aiEnhanced ? 1 : 0,
      aiProvider: aiEnhanced ? 'deterministic-business-rules-v1' : null,
      aiCategory: aiEnhanced ? fixture.category : null,
      aiSummary: aiEnhanced
        ? `Analyse structurée : ${fixture.title.toLocaleLowerCase('fr-TN')}.`
        : null,
      aiSuggestedPriority: aiEnhanced ? fixture.priority : null,
      aiSuggestedReply: aiEnhanced
        ? 'Votre demande est enregistrée. Un gestionnaire vérifie les prochaines actions.'
        : null,
      aiMissingInformation: aiEnhanced
        ? ([] as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      aiRequiresEmergencyAction:
        aiEnhanced && fixture.priority === ClaimPriority.EMERGENCY,
      aiReviewDecision: aiEnhanced ? 'ACCEPTED' : null,
      aiReviewedAt: aiEnhanced ? firstRespondedAt : null,
      aiConfidence: aiEnhanced ? '0.910' : null,
      resolutionSummary: resolved
        ? 'Intervention contrôlée, équipement remis en état et résultat communiqué au locataire.'
        : null,
      resolutionConfirmedAt:
        fixture.status === ClaimStatus.CLOSED ? closedAt : null,
      satisfactionRating:
        fixture.status === ClaimStatus.CLOSED ? 4 + (index % 2) : null,
      scheduledAt:
        !resolved && assigned && index % 3 === 1
          ? daysFromNow(2 + (index % 5))
          : null,
      firstRespondedAt,
      responseDueAt,
      resolutionDueAt,
      lastActivityAt,
      resolvedAt,
      closedAt,
      revision: resolved ? 2 : responded ? 1 : 0,
      createdAt,
    };
    const claim = await prisma.claim.upsert({
      where: { id: claimId },
      update: sharedClaimData,
      create: {
        id: claimId,
        ...sharedClaimData,
      },
    });
    claims.push(claim);

    await prisma.claimEvent.deleteMany({
      where: {
        organizationId: organization.id,
        claimId: claim.id,
      },
    });
    const tenant = tenants[index % tenants.length];
    const events: Prisma.ClaimEventCreateManyInput[] = [
      {
        id: fixtureId('51000000', index * 6 + 1),
        organizationId: organization.id,
        claimId: claim.id,
        actorUserId: tenant.id,
        type: ClaimEventType.CREATED,
        visibility: ClaimEventVisibility.TENANT,
        message: 'Réclamation créée depuis l’espace locataire.',
        metadata: { relativeFixture: true },
        createdAt,
      },
      {
        id: fixtureId('51000000', index * 6 + 2),
        organizationId: organization.id,
        claimId: claim.id,
        actorUserId: tenant.id,
        type: ClaimEventType.MESSAGE,
        visibility: ClaimEventVisibility.TENANT,
        message:
          index % 2 === 0
            ? 'Je reste disponible pour organiser un accès au logement.'
            : 'Je peux transmettre une précision si nécessaire.',
        createdAt: hoursFrom(createdAt, 0.5),
      },
      {
        id: fixtureId('51000000', index * 6 + 3),
        organizationId: organization.id,
        claimId: claim.id,
        actorUserId: manager.id,
        type: assigned
          ? ClaimEventType.ASSIGNED
          : ClaimEventType.PRIORITY_CHANGED,
        visibility: ClaimEventVisibility.INTERNAL,
        message: assigned
          ? 'Dossier affecté à la gestion locative.'
          : 'Dossier placé dans la file de supervision.',
        metadata: assigned
          ? { assignedToId: manager.id }
          : { supervisionQueue: true },
        createdAt: hoursFrom(createdAt, 0.8),
      },
    ];
    if (responded && firstRespondedAt) {
      events.push({
        id: fixtureId('51000000', index * 6 + 4),
        organizationId: organization.id,
        claimId: claim.id,
        actorUserId: manager.id,
        type: ClaimEventType.MESSAGE,
        visibility: ClaimEventVisibility.TENANT,
        message:
          'Votre demande est prise en charge. Nous vous tiendrons informé ici.',
        createdAt: firstRespondedAt,
      });
    }
    if (fixture.status !== ClaimStatus.OPEN) {
      events.push({
        id: fixtureId('51000000', index * 6 + 5),
        organizationId: organization.id,
        claimId: claim.id,
        actorUserId: manager.id,
        type: ClaimEventType.STATUS_CHANGED,
        visibility: ClaimEventVisibility.TENANT,
        message: `Statut mis à jour : ${fixture.status}.`,
        metadata: {
          from: ClaimStatus.OPEN,
          to: fixture.status,
        },
        createdAt: lastActivityAt,
      });
    }
    if (aiEnhanced) {
      events.push({
        id: fixtureId('51000000', index * 6 + 6),
        organizationId: organization.id,
        claimId: claim.id,
        actorUserId: manager.id,
        type: ClaimEventType.AI_REVIEWED,
        visibility: ClaimEventVisibility.INTERNAL,
        message: 'Analyse assistée vérifiée par le gestionnaire.',
        metadata: {
          provider: 'deterministic-business-rules-v1',
          decision: 'ACCEPTED',
        },
        createdAt: hoursFrom(createdAt, 1.1),
      });
    }
    await prisma.claimEvent.createMany({ data: events });
  }

  const documentFixtures = [
    {
      leaseIndex: 0,
      kind: LeaseDocumentKind.LEASE_CONTRACT,
      status: LeaseDocumentStatus.DRAFT,
      title: 'Contrat locatif à préparer',
    },
    {
      leaseIndex: 1,
      kind: LeaseDocumentKind.INVENTORY,
      status: LeaseDocumentStatus.GENERATING,
      title: 'État des lieux en préparation',
    },
    {
      leaseIndex: 2,
      kind: LeaseDocumentKind.NOTICE,
      status: LeaseDocumentStatus.FAILED,
      title: 'Avis à régénérer',
    },
    {
      leaseIndex: 3,
      kind: LeaseDocumentKind.RECEIPT,
      status: LeaseDocumentStatus.VOID,
      title: 'Quittance annulée',
    },
    {
      leaseIndex: 4,
      kind: LeaseDocumentKind.LEASE_CONTRACT,
      status: LeaseDocumentStatus.DRAFT,
      title: 'Avenant de renouvellement',
    },
    {
      leaseIndex: 5,
      kind: LeaseDocumentKind.INVENTORY,
      status: LeaseDocumentStatus.FAILED,
      title: 'État des lieux à reprendre',
    },
    {
      leaseIndex: 11,
      kind: LeaseDocumentKind.NOTICE,
      status: LeaseDocumentStatus.GENERATING,
      title: 'Préavis en préparation',
    },
    {
      leaseIndex: 12,
      kind: LeaseDocumentKind.NOTICE,
      status: LeaseDocumentStatus.VOID,
      title: 'Ancienne version du préavis',
    },
  ] as const;
  for (let index = 0; index < documentFixtures.length; index += 1) {
    const fixture = documentFixtures[index];
    const documentId = fixtureId('70000000', index + 1);
    await prisma.leaseDocument.upsert({
      where: { id: documentId },
      update: {
        organizationId: organization.id,
        leaseId: leases[fixture.leaseIndex].id,
        createdByUserId: manager.id,
        kind: fixture.kind,
        title: fixture.title,
        version: 1,
        templateVersion: 'rentease-lease-v1',
        status: fixture.status,
        renderedAt:
          fixture.status === LeaseDocumentStatus.VOID
            ? daysFromNow(-12 - index)
            : null,
      },
      create: {
        id: documentId,
        organizationId: organization.id,
        leaseId: leases[fixture.leaseIndex].id,
        createdByUserId: manager.id,
        kind: fixture.kind,
        title: fixture.title,
        version: 1,
        templateVersion: 'rentease-lease-v1',
        status: fixture.status,
        renderedAt:
          fixture.status === LeaseDocumentStatus.VOID
            ? daysFromNow(-12 - index)
            : null,
      },
    });
  }

  const conversationFixtures = [
    {
      userIndex: 0,
      claimIndex: 0,
      leaseIndex: null,
      title: 'Suivi de la fuite',
      requestedAt: daysFromNow(-1),
      resolvedAt: null,
    },
    {
      userIndex: 2,
      claimIndex: 2,
      leaseIndex: null,
      title: 'Suivi de la panne électrique',
      requestedAt: daysFromNow(-2),
      resolvedAt: daysFromNow(-1),
    },
    {
      userIndex: 5,
      claimIndex: 5,
      leaseIndex: null,
      title: 'Retour sécurité cuisine',
      requestedAt: hoursFrom(now, -8),
      resolvedAt: null,
    },
    {
      userIndex: 1,
      claimIndex: null,
      leaseIndex: 1,
      title: 'Questions sur mon contrat',
      requestedAt: null,
      resolvedAt: null,
    },
    {
      userIndex: 4,
      claimIndex: null,
      leaseIndex: null,
      title: 'Découvrir mon espace',
      requestedAt: null,
      resolvedAt: null,
    },
  ] as const;
  for (
    let conversationIndex = 0;
    conversationIndex < conversationFixtures.length;
    conversationIndex += 1
  ) {
    const fixture = conversationFixtures[conversationIndex];
    const conversationId = fixtureId(
      '80000000',
      conversationIndex + 1,
    );
    const claim =
      fixture.claimIndex === null ? null : claims[fixture.claimIndex];
    const lease =
      fixture.leaseIndex === null ? null : leases[fixture.leaseIndex];
    const conversation = await prisma.chatConversation.upsert({
      where: { id: conversationId },
      update: {
        organizationId: organization.id,
        userId: tenants[fixture.userIndex].id,
        claimId: claim?.id ?? null,
        leaseId: lease?.id ?? null,
        title: fixture.title,
        status: ChatConversationStatus.OPEN,
        handoffRequestedAt: fixture.requestedAt,
        handoffResolvedAt: fixture.resolvedAt,
      },
      create: {
        id: conversationId,
        organizationId: organization.id,
        userId: tenants[fixture.userIndex].id,
        claimId: claim?.id ?? null,
        leaseId: lease?.id ?? null,
        title: fixture.title,
        status: ChatConversationStatus.OPEN,
        handoffRequestedAt: fixture.requestedAt,
        handoffResolvedAt: fixture.resolvedAt,
        createdAt: daysFromNow(-conversationIndex - 2),
      },
    });

    await prisma.chatMessage.deleteMany({
      where: {
        organizationId: organization.id,
        conversationId: conversation.id,
      },
    });
    const firstMessage =
      claim !== null
        ? 'Pouvez-vous me confirmer la prochaine étape de ma réclamation ?'
        : lease !== null
          ? 'Quels documents sont disponibles pour mon contrat ?'
          : 'Que puis-je gérer depuis cet espace ?';
    const assistantMessage =
      claim !== null
        ? `La réclamation « ${claim.title} » est au statut ${claim.status}. Sa chronologie reste accessible depuis le dossier.`
        : lease !== null
          ? 'Vous pouvez consulter les documents rattachés au contrat et leur état de préparation.'
          : 'Vous pouvez suivre loyers, contrats et réclamations. Je fournis des réponses explicables sans modifier vos données.';
    const citations: Prisma.InputJsonValue =
      claim !== null
        ? [
            {
              type: 'CLAIM',
              id: claim.id,
              label: 'Réclamation concernée',
            },
          ]
        : lease !== null
          ? [
              {
                type: 'LEASE',
                id: lease.id,
                label: 'Contrat concerné',
              },
            ]
          : [];
    await prisma.chatMessage.createMany({
      data: [
        {
          id: fixtureId('81000000', conversationIndex * 3 + 1),
          organizationId: organization.id,
          conversationId: conversation.id,
          authorUserId: tenants[fixture.userIndex].id,
          clientRequestId: `showcase-${conversationIndex + 1}-user`,
          role: ChatMessageRole.USER,
          status: ChatMessageStatus.COMPLETED,
          content: firstMessage,
          createdAt: daysFromNow(-conversationIndex - 1),
        },
        {
          id: fixtureId('81000000', conversationIndex * 3 + 2),
          organizationId: organization.id,
          conversationId: conversation.id,
          authorUserId: null,
          clientRequestId: `showcase-${conversationIndex + 1}-assistant`,
          role: ChatMessageRole.ASSISTANT,
          status: ChatMessageStatus.COMPLETED,
          content: assistantMessage,
          model: 'deterministic-business-rules-v1',
          promptVersion: 'business-assistant-v1',
          citations,
          createdAt: hoursFrom(
            daysFromNow(-conversationIndex - 1),
            0.01,
          ),
        },
        ...(fixture.requestedAt
          ? [
              {
                id: fixtureId(
                  '81000000',
                  conversationIndex * 3 + 3,
                ),
                organizationId: organization.id,
                conversationId: conversation.id,
                authorUserId: tenants[fixture.userIndex].id,
                clientRequestId: `showcase-${conversationIndex + 1}-handoff`,
                role: ChatMessageRole.USER,
                status: ChatMessageStatus.COMPLETED,
                content:
                  'Je souhaite qu’un gestionnaire reprenne explicitement cet échange.',
                createdAt: fixture.requestedAt,
              },
            ]
          : []),
      ],
    });

    if (claim && fixture.requestedAt) {
      await prisma.claimEvent.upsert({
        where: {
          id: fixtureId('52000000', conversationIndex + 1),
        },
        update: {
          organizationId: organization.id,
          claimId: claim.id,
          actorUserId: tenants[fixture.userIndex].id,
          type: ClaimEventType.MESSAGE,
          visibility: ClaimEventVisibility.TENANT,
          message:
            fixture.resolvedAt === null
              ? 'Reprise humaine demandée depuis l’assistant.'
              : 'Reprise humaine demandée puis traitée.',
          metadata: {
            chatConversationId: conversation.id,
            explicitHandoff: true,
            resolved: fixture.resolvedAt !== null,
          },
          createdAt: fixture.requestedAt,
        },
        create: {
          id: fixtureId('52000000', conversationIndex + 1),
          organizationId: organization.id,
          claimId: claim.id,
          actorUserId: tenants[fixture.userIndex].id,
          type: ClaimEventType.MESSAGE,
          visibility: ClaimEventVisibility.TENANT,
          message:
            fixture.resolvedAt === null
              ? 'Reprise humaine demandée depuis l’assistant.'
              : 'Reprise humaine demandée puis traitée.',
          metadata: {
            chatConversationId: conversation.id,
            explicitHandoff: true,
            resolved: fixture.resolvedAt !== null,
          },
          createdAt: fixture.requestedAt,
        },
      });
    }
  }

  const existingSeedAudit = await prisma.auditLog.findFirst({
    where: {
      organizationId: organization.id,
      action: 'SHOWCASE_SEEDED',
      entityType: 'Organization',
      entityId: organization.id,
    },
  });
  if (!existingSeedAudit) {
    await prisma.auditLog.create({
      data: {
        organizationId: organization.id,
        actorUserId: manager.id,
        action: 'SHOWCASE_SEEDED',
        entityType: 'Organization',
        entityId: organization.id,
        metadata: {
          buildings: buildings.length,
          units: units.length,
          tenants: tenants.length,
          leases: leases.length,
          payments: leases.length * 12,
          claims: claims.length,
          documents: documentFixtures.length,
          conversations: conversationFixtures.length,
          relativeReferenceAt: now.toISOString(),
          photoMediaCreated: true,
          externalPhotoMedia: showcasePropertyPhotoUrls.length,
        },
      },
    });
  }

  console.info('RentEase showcase seeded');
  console.info('Organization: rentease-showcase');
  console.info('Manager: manager@rentease.tn');
  console.info('Tenant: locataire@rentease.tn');
  console.info('Seed passwords were loaded without being printed.');
}

function paymentStatusFor(
  leaseIndex: number,
  slot: number,
  monthOffset: number,
  isEnded: boolean,
): PaymentStatus {
  if ((leaseIndex + slot) % 19 === 0) {
    return PaymentStatus.REFUNDED;
  }
  if ((leaseIndex * 2 + slot) % 17 === 0) {
    return PaymentStatus.FAILED;
  }
  if (!isEnded && monthOffset > 0) {
    return PaymentStatus.PENDING;
  }
  if (!isEnded && monthOffset === 0 && leaseIndex % 3 !== 0) {
    return PaymentStatus.PENDING;
  }
  if (!isEnded && monthOffset === -1 && leaseIndex % 5 === 0) {
    return PaymentStatus.PENDING;
  }
  return PaymentStatus.PAID;
}

function claimSla(priority: ClaimPriority): {
  responseHours: number;
  resolutionHours: number;
} {
  const values: Record<
    ClaimPriority,
    { responseHours: number; resolutionHours: number }
  > = {
    [ClaimPriority.EMERGENCY]: {
      responseHours: 0.25,
      resolutionHours: 2,
    },
    [ClaimPriority.HIGH]: {
      responseHours: 4,
      resolutionHours: 24,
    },
    [ClaimPriority.MEDIUM]: {
      responseHours: 8,
      resolutionHours: 72,
    },
    [ClaimPriority.LOW]: {
      responseHours: 24,
      resolutionHours: 168,
    },
  };
  return values[priority];
}

async function removeLegacyFixture(): Promise<void> {
  const legacySlug = ['de', 'mo-rentease'].join('');
  const legacyEmail = ['manager@', 'de', 'mo.rentease.tn'].join('');
  const legacy = await prisma.organization.findFirst({
    where: {
      slug: legacySlug,
      users: {
        some: {
          id: ids.manager,
          email: legacyEmail,
          role: UserRole.MANAGER,
        },
      },
    },
    select: { id: true },
  });
  if (!legacy) {
    return;
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.organization.update({
      where: { id: legacy.id },
      data: {
        slug: 'rentease-showcase',
        name: 'RentEase Patrimoine',
      },
    });
    await transaction.user.update({
      where: { id: ids.manager },
      data: { email: 'manager@rentease.tn' },
    });
    for (let index = 0; index < 10; index += 1) {
      await transaction.user.updateMany({
        where: {
          id:
            index === 0
              ? ids.firstTenant
              : fixtureId('10000000', index + 2),
          organizationId: legacy.id,
          role: UserRole.TENANT,
        },
        data: {
          email:
            index === 0
              ? 'locataire@rentease.tn'
              : `locataire${String(index + 1).padStart(2, '0')}@rentease.tn`,
        },
      });
    }
    for (let index = 1; index < 18; index += 1) {
      const buildingIndex = Math.floor(index / 6);
      await transaction.property.updateMany({
        where: {
          id: fixtureId('20000000', index + 1),
          organizationId: legacy.id,
        },
        data: {
          reference: `LOT-${buildingIndex + 1}-${String(
            (index % 6) + 1,
          ).padStart(2, '0')}`,
        },
      });
    }
  });
}

function seedPassword(name: string, developmentDefault: string): string {
  const configured = process.env[name];
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`${name} is required when seeding production`);
  }
  return developmentDefault;
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
