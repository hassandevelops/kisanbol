import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GRAMS_PER_MAUND,
  gramsToMaunds,
  maundToGrams,
  paisaToRupees,
  pricePer100KgRupeesToPaisaPerKg,
  pricePerMaundRupeesToPaisaPerKg,
  roundToStep,
  rupeesToPaisa,
} from './units.ts';
import { maskPhone } from './privacy.ts';
import { resolveCropByText } from './crop-matching.ts';
import { CROP_SEED } from './crop-seed.ts';

test('rupees and paisa convert without float drift', () => {
  assert.equal(rupeesToPaisa(43.55), 4355);
  assert.equal(rupeesToPaisa(0.1 + 0.2), 30);
  assert.equal(paisaToRupees(4355), 43.55);
  assert.throws(() => rupeesToPaisa(Number.NaN), TypeError);
});

test('maunds convert to grams at 1 maund = 40 kg', () => {
  assert.equal(GRAMS_PER_MAUND, 40_000);
  assert.equal(maundToGrams(1), 40_000);
  assert.equal(maundToGrams(1.5), 60_000);
  assert.equal(gramsToMaunds(60_000), 1.5);
  assert.throws(() => maundToGrams(-1), RangeError);
});

test('AMIS Rs/100kg prices become paisa per kg', () => {
  // AMIS quotes potato at Rs 4100-4500 per 100 kg -> Rs 41-45 per kg.
  assert.equal(pricePer100KgRupeesToPaisaPerKg(4300), 4300);
  assert.equal(pricePer100KgRupeesToPaisaPerKg(4300.4), 4300);
  assert.throws(() => pricePer100KgRupeesToPaisaPerKg(0), RangeError);
});

test('maund-quoted sources are converted correctly', () => {
  // Rs 4000 per 40 kg -> Rs 100 per kg -> 10000 paisa.
  assert.equal(pricePerMaundRupeesToPaisaPerKg(4000), 10_000);
});

test('roundToStep rounds to the nearest rupee step', () => {
  assert.equal(roundToStep(5725, 500), 5500);
  assert.equal(roundToStep(5780, 500), 6000);
  assert.throws(() => roundToStep(100, 0), RangeError);
});

test('maskPhone hides the middle digits', () => {
  assert.equal(maskPhone('+923001234567'), '+92*******567');
  assert.equal(maskPhone('12345'), '*****');
});

test('crop matching is conservative', () => {
  assert.equal(resolveCropByText(CROP_SEED, 'aloo')?.slug, 'potato');
  assert.equal(resolveCropByText(CROP_SEED, 'kheera'), undefined);
});
