// Money is always integer paisa; weight is always integer grams.
export const GRAMS_PER_KG = 1000;
export const GRAMS_PER_MAUND = 40 * GRAMS_PER_KG;
export const PAISA_PER_RUPEE = 100;

function toInt(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${label} must be a non-negative number`);
  return Math.round(value);
}

export const kgToGrams = (kg: number) => toInt(kg * GRAMS_PER_KG, "kg");
export const maundsToGrams = (maunds: number) => toInt(maunds * GRAMS_PER_MAUND, "maunds");
export const rupeesToPaisa = (rupees: number) => toInt(rupees * PAISA_PER_RUPEE, "rupees");
export const gramsToKg = (grams: number) => grams / GRAMS_PER_KG;

/** Price of `qtyG` grams at `pricePerKgPaisa`, rounded to the nearest paisa. */
export const lineTotalPaisa = (qtyG: number, pricePerKgPaisa: number) =>
  Math.round((qtyG * pricePerKgPaisa) / GRAMS_PER_KG);

/** "Rs 1,234.50" — display only; never parse this back. */
export function formatPaisa(paisa: number): string {
  const rupees = paisa / PAISA_PER_RUPEE;
  return `Rs ${rupees.toLocaleString("en-PK", { minimumFractionDigits: paisa % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}
