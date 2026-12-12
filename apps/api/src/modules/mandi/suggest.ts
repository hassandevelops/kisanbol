/**
 * Suggested platform price from mandi data.
 *
 * The farmer always names his own price; this is only what the voice agent
 * offers as a suggestion ("today tomatoes are Rs X at the Multan mandi; you
 * could ask Rs Y"). Keep it explainable: modal price + a fixed uplift, rounded
 * to a sane rupee step, never below the modal price.
 */
import { ModuleError } from '../lib/errors.ts';
import { roundToStep } from '../lib/units.ts';

export type SuggestedPriceInput = {
  minPaisaPerKg: number;
  maxPaisaPerKg: number;
  modalPaisaPerKg: number;
};

export type SuggestPriceOptions = {
  /** Default 15%. Bounded to 0-100 to catch config mistakes. */
  upliftPct?: number;
  /** Default Rs 5 per kg. */
  stepPaisaPerKg?: number;
};

export type SuggestedPrice = {
  suggestedPaisaPerKg: number;
  upliftPct: number;
  stepPaisaPerKg: number;
};

function assertRecord(input: SuggestedPriceInput): void {
  const values = [
    input.minPaisaPerKg,
    input.maxPaisaPerKg,
    input.modalPaisaPerKg,
  ];

  if (values.some((value) => !Number.isSafeInteger(value) || value <= 0)) {
    throw new ModuleError(
      'invalid_mandi_price',
      422,
      'Mandi prices must be positive integer paisa per kg.',
    );
  }

  if (
    input.minPaisaPerKg > input.maxPaisaPerKg ||
    input.modalPaisaPerKg < input.minPaisaPerKg ||
    input.modalPaisaPerKg > input.maxPaisaPerKg
  ) {
    throw new ModuleError(
      'invalid_mandi_price',
      422,
      'Mandi price range is inconsistent.',
    );
  }
}

export function computeSuggestedPrice(
  input: SuggestedPriceInput,
  options: SuggestPriceOptions = {},
): SuggestedPrice {
  assertRecord(input);

  const upliftPct = options.upliftPct ?? 15;
  const stepPaisaPerKg = options.stepPaisaPerKg ?? 500;

  if (upliftPct < 0 || upliftPct > 100) {
    throw new ModuleError(
      'invalid_mandi_price',
      422,
      'Uplift must be between 0 and 100 percent.',
    );
  }
  if (!Number.isSafeInteger(stepPaisaPerKg) || stepPaisaPerKg <= 0) {
    throw new ModuleError(
      'invalid_mandi_price',
      422,
      'Rounding step must be a positive integer.',
    );
  }

  const raw = Math.round(input.modalPaisaPerKg * (1 + upliftPct / 100));
  const rounded = roundToStep(raw, stepPaisaPerKg);

  return {
    suggestedPaisaPerKg: Math.max(input.modalPaisaPerKg, rounded),
    upliftPct,
    stepPaisaPerKg,
  };
}
