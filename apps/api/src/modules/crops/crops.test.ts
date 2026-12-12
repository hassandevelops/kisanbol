import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CROP_SEED, validateCropSeed } from '../lib/crop-seed.ts';
import {
  findCrop,
  listCrops,
  matchCrop,
  requireCrop,
  toCropDto,
} from './service.ts';
import { buildCropSeedPlan, seedCrops, type CropSeedDb } from './seed.ts';
import { ModuleError } from '../lib/errors.ts';

test('seed is valid: unique slugs, 2-3 grades each, both languages', () => {
  assert.deepEqual(validateCropSeed(CROP_SEED), []);
});

test('listCrops returns every crop sorted with grades in sort order', () => {
  const crops = listCrops();
  assert.equal(crops.length, CROP_SEED.length);

  const tomato = crops.find((crop) => crop.slug === 'tomato');
  assert.ok(tomato);
  assert.deepEqual(
    tomato.grades.map((grade) => grade.sortOrder),
    [1, 2, 3],
  );
  assert.equal(tomato.grades[0]?.descriptionEn, 'big, red and firm');
});

test('findCrop accepts the id and the slug and rejects unknown crops', () => {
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
    matchCrop(CROP_SEED, 'Mujhe 50 kg tamatar bechna hai')?.slug,
    'tomato',
  );
  assert.equal(matchCrop(CROP_SEED, 'بھنڈی توری')?.slug, 'okra');
  assert.equal(matchCrop(CROP_SEED, 'Potato Fresh')?.slug, 'potato');
  assert.equal(matchCrop(CROP_SEED, 'wheat'), undefined);
  assert.equal(matchCrop(CROP_SEED, '   '), undefined);
});

test('crop DTO never invents extra fields', () => {
  const dto = toCropDto(CROP_SEED[0]!);
  assert.deepEqual(Object.keys(dto).sort(), [
    'grades',
    'id',
    'nameEn',
    'nameUr',
    'slug',
  ]);
});

test('buildCropSeedPlan links every grade to a known crop', () => {
  const plan = buildCropSeedPlan();
  assert.equal(plan.crops.length, CROP_SEED.length);
  assert.equal(
    plan.grades.length,
    CROP_SEED.reduce((total, crop) => total + crop.grades.length, 0),
  );

  const slugs = new Set(plan.crops.map((crop) => crop.slug));
  for (const grade of plan.grades) {
    assert.ok(slugs.has(grade.cropSlug), `orphan grade ${grade.slug}`);
  }
});

test('buildCropSeedPlan rejects a broken seed', () => {
  assert.throws(
    () =>
      buildCropSeedPlan([
        {
          slug: 'Bad Slug',
          nameEn: 'Bad',
          nameUr: '',
          aliases: [],
          grades: [],
        } as never,
      ]),
    /Invalid crop seed/,
  );
});

test('seedCrops upserts crops and replaces their grades', async () => {
  const calls = { upserts: 0, deletes: 0, creates: 0 };
  let nextId = 0;

  const db: CropSeedDb = {
    crop: {
      async upsert() {
        calls.upserts += 1;
        nextId += 1;
        return { id: `crop-${nextId}` };
      },
    },
    cropGrade: {
      async deleteMany() {
        calls.deletes += 1;
        return { count: 0 };
      },
      async createMany(args) {
        calls.creates += args.data.length;
        return { count: args.data.length };
      },
    },
  };

  const result = await seedCrops(db);
  assert.equal(result.crops, CROP_SEED.length);
  assert.equal(result.grades, calls.creates);
  assert.equal(calls.upserts, CROP_SEED.length);
  assert.equal(calls.deletes, CROP_SEED.length);
});
