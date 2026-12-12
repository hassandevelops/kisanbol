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
    deleteMany(args: { where: { cropId: string } }): Promise<unknown>;
    createMany(args: {
      data: Array<Omit<CropGradeSeedRow, 'cropSlug'> & { cropId: string }>;
    }): Promise<{ count: number }>;
  };
};

/**
 * Idempotent: upserts crops by slug, then replaces their grades. Called from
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

    await db.cropGrade.deleteMany({ where: { cropId: saved.id } });

    const rows = plan.grades
      .filter((grade) => grade.cropSlug === crop.slug)
      .map(({ cropSlug: _cropSlug, ...grade }) => ({
        ...grade,
        cropId: saved.id,
      }));

    const created = await db.cropGrade.createMany({ data: rows });
    grades += created.count;
  }

  return { crops: plan.crops.length, grades };
}
