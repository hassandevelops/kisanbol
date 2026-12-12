import { CROP_SEED, type CropSeed } from './data.ts';
import { validateCropSeed } from '../lib/crop-seed.ts';

export type CropSeedRow = {
  slug: string;
  nameEn: string;
  nameUr: string;
  aliases: string[];
};

export type CropGradeSeedRow = {
  cropSlug: string;
  slug: string;
  nameEn: string;
  nameUr: string;
  descriptionEn: string;
  descriptionUr: string;
  sortOrder: number;
};

export type CropSeedPlan = {
  crops: CropSeedRow[];
  grades: CropGradeSeedRow[];
};

/** Flattens the seed into table rows. No database access, so it is easy to test. */
export function buildCropSeedPlan(
  seed: readonly CropSeed[] = CROP_SEED,
): CropSeedPlan {
  const problems = validateCropSeed(seed);
  if (problems.length > 0) {
    throw new Error(`Invalid crop seed: ${problems.join('; ')}`);
  }

  return {
    crops: seed.map((crop) => ({
      slug: crop.slug,
      nameEn: crop.nameEn,
      nameUr: crop.nameUr,
      aliases: [...crop.aliases],
    })),
    grades: seed.flatMap((crop) =>
      crop.grades.map((grade) => ({
        cropSlug: crop.slug,
        slug: grade.slug,
        nameEn: grade.nameEn,
        nameUr: grade.nameUr,
        descriptionEn: grade.descriptionEn,
        descriptionUr: grade.descriptionUr,
        sortOrder: grade.sortOrder,
      })),
    ),
  };
}

/**
 * The slice of the Prisma client the seeder needs. Typed structurally so this
 * file never imports Hassan's Prisma client and stays testable with a fake.
 */
export type CropSeedDb = {
  crop: {
    upsert(args: {
      where: { slug: string };
      create: CropSeedRow;
      update: Omit<CropSeedRow, 'slug'>;
    }): Promise<{ id: string }>;
  };
  cropGrade: {
    upsert(args: {
      where: { cropId_slug: { cropId: string; slug: string } };
      create: Omit<CropGradeSeedRow, 'cropSlug'> & { cropId: string };
      update: Omit<CropGradeSeedRow, 'cropSlug' | 'slug'>;
    }): Promise<unknown>;
  };
};

/**
 * Idempotent: upserts crops by slug and grades by (crop, slug). Grades are never
 * deleted, because listings reference them. Called from
 * Hassan's `apps/api/prisma/seed.ts` after the crops/crop_grades tables exist.
 */
export async function seedCrops(
  db: CropSeedDb,
  seed: readonly CropSeed[] = CROP_SEED,
): Promise<{ crops: number; grades: number }> {
  const plan = buildCropSeedPlan(seed);
  let grades = 0;

  for (const crop of plan.crops) {
    const saved = await db.crop.upsert({
      where: { slug: crop.slug },
      create: crop,
      update: {
        nameEn: crop.nameEn,
        nameUr: crop.nameUr,
        aliases: crop.aliases,
      },
    });

    const rows = plan.grades.filter((grade) => grade.cropSlug === crop.slug);
    for (const { cropSlug: _cropSlug, slug, ...fields } of rows) {
      await db.cropGrade.upsert({
        where: { cropId_slug: { cropId: saved.id, slug } },
        create: { ...fields, slug, cropId: saved.id },
        update: fields,
      });
      grades += 1;
    }
  }

  return { crops: plan.crops.length, grades };
}
