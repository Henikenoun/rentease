import {
  DEFAULT_INDEXATION_RATE_PERCENT,
  addYears,
  buildRevisionSchedule,
  contractYearAt,
  nextRevision,
  notificationDateFor,
  rentAt,
} from './rent-indexation';
import { computeWithholding, type WithholdingRate } from './withholding';

const startsAt = new Date('2026-01-01T00:00:00.000Z');

describe('BES-01 — indexation annuelle', () => {
  it('applique le taux par défaut de 5 % prévu au cahier des charges', () => {
    expect(DEFAULT_INDEXATION_RATE_PERCENT).toBe(5);
  });

  it("reproduit l'exemple du cahier des charges : 800 → 840 → 882 → 926,10", () => {
    const schedule = buildRevisionSchedule({ baseRent: 800, startsAt }, 4);

    expect(schedule.map((revision) => revision.newRent)).toEqual([
      840, 882, 926.1,
    ]);
  });

  it("ne produit aucune révision pendant la première année", () => {
    expect(buildRevisionSchedule({ baseRent: 800, startsAt }, 1)).toHaveLength(0);
  });

  it('compose sur le loyer précédent, pas sur le loyer de base', () => {
    const schedule = buildRevisionSchedule({ baseRent: 1000, startsAt }, 3);

    expect(schedule[0]).toMatchObject({ previousRent: 1000, newRent: 1050 });
    // Composé : 1102,50 et non 1100.
    expect(schedule[1]).toMatchObject({ previousRent: 1050, newRent: 1102.5 });
  });

  it('place chaque effet à la date anniversaire', () => {
    const schedule = buildRevisionSchedule({ baseRent: 800, startsAt }, 3);

    expect(schedule[0]?.effectiveAt.toISOString()).toBe(
      '2027-01-01T00:00:00.000Z',
    );
    expect(schedule[1]?.effectiveAt.toISOString()).toBe(
      '2028-01-01T00:00:00.000Z',
    );
  });

  it('respecte un taux négocié différent du défaut', () => {
    const schedule = buildRevisionSchedule(
      { baseRent: 1000, ratePercent: 3, startsAt },
      2,
    );

    expect(schedule[0]?.newRent).toBe(1030);
  });

  it("suit une date d'effet distincte de la date de début", () => {
    const schedule = buildRevisionSchedule(
      {
        baseRent: 800,
        startsAt,
        indexationStartsAt: new Date('2026-04-01T00:00:00.000Z'),
      },
      2,
    );

    expect(schedule[0]?.effectiveAt.toISOString()).toBe(
      '2027-04-01T00:00:00.000Z',
    );
  });

  it('replie le 29 février sur le 28', () => {
    const bissextile = new Date('2024-02-29T00:00:00.000Z');

    expect(addYears(bissextile, 1).toISOString()).toBe(
      '2025-02-28T00:00:00.000Z',
    );
  });

  it("détermine l'année contractuelle en cours", () => {
    expect(contractYearAt(startsAt, new Date('2026-06-15T00:00:00.000Z'))).toBe(1);
    expect(contractYearAt(startsAt, new Date('2027-01-01T00:00:00.000Z'))).toBe(2);
    expect(contractYearAt(startsAt, new Date('2029-05-01T00:00:00.000Z'))).toBe(4);
  });

  it('donne le loyer applicable à une date', () => {
    const lease = { baseRent: 800, startsAt };

    expect(rentAt(lease, new Date('2026-12-31T00:00:00.000Z'))).toBe(800);
    expect(rentAt(lease, new Date('2027-01-01T00:00:00.000Z'))).toBe(840);
    expect(rentAt(lease, new Date('2029-02-01T00:00:00.000Z'))).toBe(926.1);
  });

  it('annonce la prochaine révision à venir', () => {
    const upcoming = nextRevision(
      { baseRent: 800, startsAt },
      new Date('2026-11-01T00:00:00.000Z'),
    );

    expect(upcoming).toMatchObject({ contractYear: 2, newRent: 840 });
  });
});

describe('BES-02 — date de déclenchement de l’alerte', () => {
  it('recule la date d’effet du délai d’anticipation retenu', () => {
    const revision = buildRevisionSchedule({ baseRent: 800, startsAt }, 2)[0];

    expect(notificationDateFor(revision!, 30).toISOString()).toBe(
      '2026-12-02T00:00:00.000Z',
    );
    expect(notificationDateFor(revision!, 60).toISOString()).toBe(
      '2026-11-02T00:00:00.000Z',
    );
  });
});

describe('BES-03 — retenue à la source', () => {
  const personnePhysique: WithholdingRate = {
    code: 'RAS-PP',
    label: 'Personne physique',
    ratePercent: 1.5,
    isActive: true,
  };

  it('applique le taux de base des personnes physiques', () => {
    const result = computeWithholding(1000, personnePhysique);

    expect(result.withheldAmount).toBe(15);
    expect(result.netAmount).toBe(985);
    expect(result.rateCode).toBe('RAS-PP');
  });

  it('applique un taux professionnel de 5 %', () => {
    const result = computeWithholding(1200, {
      code: 'RAS-PM-IS',
      label: 'Personne morale à l’IS',
      ratePercent: 5,
      isActive: true,
    });

    expect(result.withheldAmount).toBe(60);
    expect(result.netAmount).toBe(1140);
  });

  it('applique 15 % à un non-résident', () => {
    const result = computeWithholding(2000, {
      code: 'RAS-NR',
      label: 'Non-résident',
      ratePercent: 15,
      isActive: true,
    });

    expect(result.withheldAmount).toBe(300);
    expect(result.netAmount).toBe(1700);
  });

  it('ne retient rien sur un cas exonéré', () => {
    const result = computeWithholding(900, {
      code: 'RAS-EXO',
      label: 'Exonéré',
      ratePercent: 0,
      isActive: true,
    });

    expect(result.withheldAmount).toBe(0);
    expect(result.netAmount).toBe(900);
  });

  it('ne retient rien quand aucun code n’est rattaché au bail', () => {
    const result = computeWithholding(900, null);

    expect(result.withheldAmount).toBe(0);
    expect(result.netAmount).toBe(900);
    expect(result.rateCode).toBeNull();
  });

  it('ignore un taux désactivé par l’administrateur', () => {
    const result = computeWithholding(900, {
      ...personnePhysique,
      isActive: false,
    });

    expect(result.withheldAmount).toBe(0);
    expect(result.netAmount).toBe(900);
  });

  it('arrondit la retenue au centime', () => {
    const result = computeWithholding(1925.33, personnePhysique);

    // 1925,33 × 1,5 % = 28,87995 → 28,88
    expect(result.withheldAmount).toBe(28.88);
    expect(result.netAmount).toBe(1896.45);
  });
});
