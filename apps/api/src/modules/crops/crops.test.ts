import { test } from 'vitest';
import assert from 'node:assert/strict';
import { CROP_SEED, validateCropSeed } from '../lib/crop-seed';
import { findCrop, listCrops, matchCrop, requireCrop, toCropDto } from './service';
import { buildCropSeedPlan, seedCrops, type CropSeedDb } from './seed';
import { ModuleError } from '../lib/errors';

test('seed is valid: unique ids, 2-3 graded A/B/C, both languages', () => {
  assert.deepEqual(validateCropSeed(CROP_SEED), []);
});

test('listCrops returns every crop with its grades in seed order', () => {
  const crops = listCrops();
  assert.equal(crops.length, CROP_SEED.length);

  const tomato = crops.find((crop) => crop.id === 'tomato');
  assert.ok(tomato);
  assert.deepEqual(
    tomato.grades.map((grade) => grade.code),
    ['A', 'B', 'C'],
  );
  assert.equal(tomato.grades[0]?.descriptions.en, 'big, red and firm');
});

test('findCrop accepts the id and rejects unknown crops', () => {
  assert.equal(findCrop(CROP_SEED, 'tomato')?.nameEn, 'Tomato');
  assert.equal(findCrop(CROP_SEED, 'nope'), undefined);
});

test('requireCrop throws a typed 404', () => {
  assert.throws(
    () => requireCrop(CROP_SEED, 'nope'),
    (error: unknown) =>
      error instanceof ModuleError &&
      error.code === 'crop_not_found' &&
      error.statusCode === 404,
  );
});

test('matchCrop maps spoken and AMIS-style text to a crop', () => {
  assert.equal(
    matchCrop(CROP_SEED, 'Mujhe 50 kg tamatar bechna hai')?.id,
    'tomato',
  );
  assert.equal(matchCrop(CROP_SEED, 'بھنڈی توری')?.id, 'okra');
  assert.equal(matchCrop(CROP_SEED, 'Potato Fresh')?.id, 'potato');
  assert.equal(matchCrop(CROP_SEED, 'wheat'), undefined);
  assert.equal(matchCrop(CROP_SEED, '   '), undefined);
});

test('crop DTO matches the core Crop model and adds nothing', () => {
  const dto = toCropDto(CROP_SEED[0]!);
  assert.deepEqual(Object.keys(dto).sort(), [
    'grades',
    'id',
    'nameEn',
    'nameUr',
  ]);
  assert.deepEqual(Object.keys(dto.grades[0]!).sort(), ['code', 'descriptions']);
});

test('buildCropSeedPlan returns one row per crop with JSON grades', () => {
  const rows = buildCropSeedPlan();
  assert.equal(rows.length, CROP_SEED.length);
  for (const row of rows) {
    assert.deepEqual(Object.keys(row).sort(), [
      'grades',
      'id',
      'nameEn',
      'nameUr',
    ]);
    assert.equal(row.grades.length, 3);
    assert.equal(row.grades[0]?.code, 'A');
  }
});

test('buildCropSeedPlan rejects a broken seed', () => {
  assert.throws(
    () =>
      buildCropSeedPlan([
        {
          id: 'Bad Slug',
          nameEn: 'Bad',
          nameUr: '',
          aliases: [],
          grades: [],
        } as never,
      ]),
    /Invalid crop seed/,
  );
});

test('seedCrops upserts every crop by id, idempotently', async () => {
  const seen: Array<{ where: { id: string }; grades: unknown }> = [];

  const db: CropSeedDb = {
    crop: {
      async upsert(args) {
        seen.push({ where: args.where, grades: args.create.grades });
        return { id: args.where.id };
      },
    },
  };

  const first = await seedCrops(db);
  const second = await seedCrops(db);

  assert.deepEqual(first, {
    crops: CROP_SEED.length,
    grades: CROP_SEED.length * 3,
  });
  assert.deepEqual(second, first);
  assert.equal(seen.length, CROP_SEED.length * 2);
  assert.deepEqual(
    seen.map((call) => call.where.id).slice(0, CROP_SEED.length),
    CROP_SEED.map((crop) => crop.id),
  );
});
