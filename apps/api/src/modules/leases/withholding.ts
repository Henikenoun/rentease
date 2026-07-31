/**
 * BES-03 — Retenue à la source.
 *
 * Le calcul est ici ; les taux, eux, vivent en base (`tax_withholding_rates`)
 * et restent modifiables par l'administrateur. Aucun taux n'est écrit dans ce
 * fichier : le passer en dur obligerait à livrer une version à chaque loi de
 * finances.
 */

export interface WithholdingRate {
  code: string;
  label: string;
  /** Pourcentage appliqué à la base. 1.5 signifie 1,5 %. */
  ratePercent: number;
  isActive: boolean;
}

export interface WithholdingBreakdown {
  /** Loyer avant retenue, tel que facturé. */
  grossAmount: number;
  withheldAmount: number;
  /** Net à payer au bailleur. */
  netAmount: number;
  ratePercent: number;
  rateCode: string | null;
}

function round(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Décompose une échéance. Sans taux applicable — bail non rattaché, ou code
 * désactivé par l'administrateur — la retenue est nulle et le net égale le
 * brut, plutôt que d'appliquer un taux implicite.
 */
export function computeWithholding(
  grossAmount: number,
  rate: WithholdingRate | null | undefined,
): WithholdingBreakdown {
  const gross = round(grossAmount);

  if (!rate || !rate.isActive || rate.ratePercent <= 0) {
    return {
      grossAmount: gross,
      withheldAmount: 0,
      netAmount: gross,
      ratePercent: rate?.ratePercent ?? 0,
      rateCode: rate?.code ?? null,
    };
  }

  const withheld = round(gross * (rate.ratePercent / 100));
  return {
    grossAmount: gross,
    withheldAmount: withheld,
    netAmount: round(gross - withheld),
    ratePercent: rate.ratePercent,
    rateCode: rate.code,
  };
}
