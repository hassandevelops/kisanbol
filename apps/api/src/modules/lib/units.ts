/**
 * Unit helpers shared by modules.
 *
 * Invariants (see CLAUDE.md): money is integer paisa (Rs 1 = 100 paisa) and
 * weight is integer grams. Convert at the edge; never store or compare floats.
 *
 * These helpers belong in `packages/shared` (Hassan owns it). Until they land
 * there, modules import them from here so the conversion maths lives once.
 */

export const PAISA_PER_RUPEE = 100;
export const GRAMS_PER_KG = 1_000;
export const KG_PER_MAUND = 40;
export const GRAMS_PER_MAUND = KG_PER_MAUND * GRAMS_PER_KG;

function assertFiniteNumber(value: number, label: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number`);
  }
}

function assertInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new TypeError(`${label} must be a safe integer`);
  }
}

/** Rs 43.55 -> 4355 paisa. Rounds to the nearest paisa. */
export function rupeesToPaisa(rupees: number): number {
  assertFiniteNumber(rupees, 'rupees');
  return Math.round(rupees * PAISA_PER_RUPEE);
}

/** 4355 paisa -> 43.55 rupees. For display only; do not do maths on this. */
export function paisaToRupees(paisa: number): number {
  assertInteger(paisa, 'paisa');
  return paisa / PAISA_PER_RUPEE;
}

/** 1.5 maunds -> 60000 g. */
export function maundToGrams(maunds: number): number {
  assertFiniteNumber(maunds, 'maunds');
  if (maunds < 0) throw new RangeError('maunds must not be negative');
  return Math.round(maunds * GRAMS_PER_MAUND);
}

/** 60000 g -> 1.5 maunds, to three decimal places. For speech only. */
export function gramsToMaunds(grams: number): number {
  assertInteger(grams, 'grams');
  return Math.round((grams / GRAMS_PER_MAUND) * 1_000) / 1_000;
}

/**
 * AMIS Punjab quotes vegetables in rupees per 100 kg, so one rupee per 100 kg
 * is exactly one paisa per kg. The formula is kept explicit so a change of
 * source unit is a one-line change here.
 */
export function pricePer100KgRupeesToPaisaPerKg(
  priceRupeesPer100Kg: number,
): number {
  assertFiniteNumber(priceRupeesPer100Kg, 'price per 100 kg');
  if (priceRupeesPer100Kg <= 0) {
    throw new RangeError('price per 100 kg must be positive');
  }
  return Math.round((priceRupeesPer100Kg * PAISA_PER_RUPEE) / 100);
}

/** For sources that quote per maund (40 kg) instead of per 100 kg. */
export function pricePerMaundRupeesToPaisaPerKg(
  priceRupeesPerMaund: number,
): number {
  assertFiniteNumber(priceRupeesPerMaund, 'price per maund');
  if (priceRupeesPerMaund <= 0) {
    throw new RangeError('price per maund must be positive');
  }
  return Math.round((priceRupeesPerMaund * PAISA_PER_RUPEE) / KG_PER_MAUND);
}

/** Rounds to the nearest `step` (e.g. Rs 5 = 500 paisa). */
export function roundToStep(value: number, step: number): number {
  assertInteger(value, 'value');
  assertInteger(step, 'step');
  if (step <= 0) throw new RangeError('step must be positive');
  return Math.round(value / step) * step;
}
