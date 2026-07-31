/**
 * BES-01 — Indexation annuelle du loyer.
 *
 * Logique pure, sans Prisma ni Nest : le calendrier des augmentations est une
 * règle métier vérifiable indépendamment du stockage et du transport.
 *
 * L'augmentation est composée : chaque année applique le taux au loyer de
 * l'année précédente, pas au loyer d'origine.
 */

/** Taux retenu quand le contrat n'en précise aucun (cahier des charges). */
export const DEFAULT_INDEXATION_RATE_PERCENT = 5;

/** Délais d'anticipation proposés pour l'alerte (BES-02). */
export const NOTICE_LEAD_DAYS = [15, 30, 60] as const;
export type NoticeLeadDays = (typeof NOTICE_LEAD_DAYS)[number];

export interface RentRevision {
  /** Rang de l'année contractuelle : 2 pour la première augmentation. */
  contractYear: number;
  previousRent: number;
  newRent: number;
  ratePercent: number;
  effectiveAt: Date;
}

export interface IndexationInput {
  baseRent: number;
  ratePercent?: number;
  startsAt: Date;
  /** Date d'effet de la première indexation si elle diffère de l'anniversaire. */
  indexationStartsAt?: Date | null;
}

/**
 * Arrondi monétaire au centime. Les montants intermédiaires ne sont jamais
 * conservés en flottant brut : chaque année repart d'une valeur arrondie,
 * ce qui rend la suite reproductible et vérifiable ligne à ligne.
 */
export function roundAmount(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Ajoute des années en conservant le jour, en repliant le 29 février. */
export function addYears(date: Date, years: number): Date {
  const result = new Date(
    Date.UTC(
      date.getUTCFullYear() + years,
      date.getUTCMonth(),
      date.getUTCDate(),
    ),
  );
  if (result.getUTCDate() !== date.getUTCDate()) {
    // 29 février reporté au 28 : on garde le mois contractuel.
    result.setUTCDate(0);
  }
  return result;
}

/**
 * Construit le calendrier des révisions jusqu'à l'année demandée.
 * L'année 1 ne produit aucune révision : l'augmentation démarre au début de
 * la deuxième année.
 */
export function buildRevisionSchedule(
  input: IndexationInput,
  throughYear: number,
): RentRevision[] {
  const rate = input.ratePercent ?? DEFAULT_INDEXATION_RATE_PERCENT;
  const anchor = input.indexationStartsAt ?? input.startsAt;
  const revisions: RentRevision[] = [];

  let currentRent = roundAmount(input.baseRent);
  for (let year = 2; year <= throughYear; year += 1) {
    const previousRent = currentRent;
    const newRent = roundAmount(previousRent * (1 + rate / 100));
    revisions.push({
      contractYear: year,
      previousRent,
      newRent,
      ratePercent: rate,
      effectiveAt: addYears(anchor, year - 1),
    });
    currentRent = newRent;
  }

  return revisions;
}

/**
 * Rang de l'année contractuelle en cours à une date donnée.
 * Vaut 1 pendant les douze premiers mois.
 */
export function contractYearAt(startsAt: Date, at: Date): number {
  if (at.getTime() < startsAt.getTime()) return 0;
  let year = 1;
  while (addYears(startsAt, year).getTime() <= at.getTime()) {
    year += 1;
  }
  return year;
}

/** Loyer applicable à une date, indexations comprises. */
export function rentAt(input: IndexationInput, at: Date): number {
  const year = contractYearAt(input.indexationStartsAt ?? input.startsAt, at);
  if (year <= 1) return roundAmount(input.baseRent);
  const schedule = buildRevisionSchedule(input, year);
  const last = schedule[schedule.length - 1];
  return last ? last.newRent : roundAmount(input.baseRent);
}

/**
 * Prochaine révision à venir après une date donnée, ou `null` si le calendrier
 * demandé est épuisé.
 */
export function nextRevision(
  input: IndexationInput,
  at: Date,
  horizonYears = 10,
): RentRevision | null {
  const schedule = buildRevisionSchedule(input, horizonYears + 1);
  return (
    schedule.find((revision) => revision.effectiveAt.getTime() > at.getTime()) ??
    null
  );
}

/** Date à laquelle l'alerte doit partir pour respecter le délai d'anticipation. */
export function notificationDateFor(
  revision: RentRevision,
  leadDays: NoticeLeadDays,
): Date {
  const scheduled = new Date(revision.effectiveAt.getTime());
  scheduled.setUTCDate(scheduled.getUTCDate() - leadDays);
  return scheduled;
}
