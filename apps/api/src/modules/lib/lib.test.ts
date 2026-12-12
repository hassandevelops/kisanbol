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
import { maskPhone, isE164Phone } from './privacy.ts';
import { resolveCropByText } from './crop-matching.ts';
import { CROP_SEED, findCropGrade } from './crop-seed.ts';
import { ModuleError, fromCoreError } from './errors.ts';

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

test('phone numbers must be E.164', () => {
  assert.equal(isE164Phone('+923001234567'), true);
  assert.equal(isE164Phone(' +923001234567 '), true);
  assert.equal(isE164Phone('03001234567'), false);
  assert.equal(isE164Phone('+92 300 1234567'), false);
  assert.equal(isE164Phone('+0123456789'), false);
});

test('findCropGrade resolves a seed grade or nothing', () => {
  assert.equal(findCropGrade(CROP_SEED, 'tomato', 'big-red')?.grade.slug, 'big-red');
  assert.equal(findCropGrade(CROP_SEED, 'tomato', 'nope'), undefined);
  assert.equal(findCropGrade(CROP_SEED, 'nope', 'big-red'), undefined);
});

test('core errors are mapped to neutral module errors', () => {
  const conflict = fromCoreError(
    Object.assign(new Error('order 42 belongs to farmer 7'), { statusCode: 409 }),
    'fallback',
  );
  assert.equal(conflict.code, 'core_rejected');
  assert.equal(conflict.statusCode, 409);
  assert.equal(conflict.message.includes('42'), false);

  assert.equal(
    fromCoreError(Object.assign(new Error('x'), { status: 401 }), 'f').code,
    'unauthenticated',
  );
  assert.equal(
    fromCoreError(Object.assign(new Error('x'), { statusCode: 404 }), 'f').statusCode,
    404,
  );
  assert.equal(fromCoreError(new Error('socket hang up'), 'f').statusCode, 502);

  const moduleError = new ModuleError('invalid_filters', 400, 'bad');
  assert.equal(fromCoreError(moduleError, 'f'), moduleError);
});

