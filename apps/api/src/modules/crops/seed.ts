import { CROP_SEED, type CropSeed } from './data';
import { validateCropSeed } from '../lib/crop-seed';

/** A `crops` row exactly as the core Prisma model defines it. */
export type CropSeedRow = {
  id: string;
  nameEn: string;
  nameUr: string;
  /** JSON: `[{ code, descriptions: { en, ur } }]` */
  grades: Array<{
    code: string;
    descriptions: { en: string; ur: string; pa?: string };
  }>;
};

/**
 * Builds the rows to upsert. No database access, so it is easy to test, and it
 * validates the seed (unique ids, 2-3 grades, English + Urdu text).
 */
export function buildCropSeedPlan(
  seed: readonly CropSeed[] = CROP_SEED,
): CropSeedRow[] {
  const problems = validateCropSeed(seed);
  if (problems.length > 0) {
    throw new Error(`Invalid crop seed: ${problems.join('; ')}`);
  }

  return seed.map((crop) => ({
    id: crop.id,
    nameEn: crop.nameEn,
    nameUr: crop.nameUr,
    grades: crop.grades.map((grade) => ({
      code: grade.code,
      descriptions: {
        en: grade.descriptions.en,
        ur: grade.descriptions.ur,
        ...(grade.descriptions.pa === undefined
          ? {}
          : { pa: grade.descriptions.pa }),
      },
    })),
  }));
}

/**
 * The slice of the Prisma client the seeder needs. Typed structurally so this
 * file never imports the generated client and stays testable with a fake.
 *
 * `grades` is `Json` in the core schema, so it is passed through as-is; the
 * generated Prisma type is `Prisma.InputJsonValue` and this structural type
 * stays compatible with it.
 */
export type CropSeedDb = {
  crop: {
    upsert(args: {
      where: { id: string };
      create: CropSeedRow;
      update: Omit<CropSeedRow, 'id'>;
    }): Promise<{ id: string }>;
  };
};

/**
 * Idempotent: upserts each crop by id (which is also the crop slug) and
 * replaces its JSON grades. Called from `apps/api/prisma/seed.ts`.
 */
export async function seedCrops(
  db: CropSeedDb,
  seed: readonly CropSeed[] = CROP_SEED,
): Promise<{ crops: number; grades: number }> {
  const rows = buildCropSeedPlan(seed);

  for (const row of rows) {
    await db.crop.upsert({
      where: { id: row.id },
      create: row,
      update: {
        nameEn: row.nameEn,
        nameUr: row.nameUr,
        grades: row.grades,
      },
    });
  }

  return {
    crops: rows.length,
    grades: rows.reduce((total, row) => total + row.grades.length, 0),
  };
}
