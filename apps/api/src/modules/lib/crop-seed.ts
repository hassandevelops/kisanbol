/**
 * Pilot crop catalogue seed.
 *
 * PLACEHOLDER SCOPE: the pilot district and final crop list are still open in
 * the PRD (`docs/PRD.md` -> Open questions). This is a small, common-vegetable
 * set shaped exactly like the final seed so swapping it is a one-file change.
 * Field agents and the voice agent only use `descriptionEn`/`descriptionUr`:
 * plain words a farmer uses, never "Grade A".
 *
 * Types live in `lib/` because the mandi importer needs the aliases too, and
 * modules must not import each other.
 */

export type CropGradeSeed = {
  slug: string;
  nameEn: string;
  nameUr: string;
  descriptionEn: string;
  descriptionUr: string;
  sortOrder: number;
};

export type CropSeed = {
  slug: string;
  nameEn: string;
  nameUr: string;
  aliases: readonly string[];
  grades: readonly CropGradeSeed[];
};

export const CROP_SEED: readonly CropSeed[] = [
  {
    slug: 'tomato',
    nameEn: 'Tomato',
    nameUr: 'ٹماٹر',
    aliases: ['tamatar', 'tamater', 'tomatoes', 'ٹماٹر'],
    grades: [
      {
        slug: 'big-red',
        nameEn: 'Big and red',
        nameUr: 'بڑے اور سرخ',
        descriptionEn: 'big, red and firm',
        descriptionUr: 'بڑے، سرخ اور سخت',
        sortOrder: 1,
      },
      {
        slug: 'mixed-medium',
        nameEn: 'Mixed medium',
        nameUr: 'درمیانے ملے جلے',
        descriptionEn: 'medium size, mixed colour',
        descriptionUr: 'درمیانے سائز، ملے جلے رنگ',
        sortOrder: 2,
      },
      {
        slug: 'small-soft',
        nameEn: 'Small and soft',
        nameUr: 'چھوٹے اور نرم',
        descriptionEn: 'small, soft, good for sauce',
        descriptionUr: 'چھوٹے، نرم، چٹنی کے لیے بہتر',
        sortOrder: 3,
      },
    ],
  },
  {
    slug: 'onion',
    nameEn: 'Onion',
    nameUr: 'پیاز',
    aliases: ['piyaz', 'pyaz', 'onions', 'پیاز'],
    grades: [
      {
        slug: 'big-firm',
        nameEn: 'Big and firm',
        nameUr: 'بڑے اور سخت',
        descriptionEn: 'big, firm and dry',
        descriptionUr: 'بڑے، سخت اور خشک',
        sortOrder: 1,
      },
      {
        slug: 'medium',
        nameEn: 'Medium',
        nameUr: 'درمیانے',
        descriptionEn: 'medium size, dry skin',
        descriptionUr: 'درمیانے سائز، خشک چھلکا',
        sortOrder: 2,
      },
      {
        slug: 'small',
        nameEn: 'Small',
        nameUr: 'چھوٹے',
        descriptionEn: 'small, good for home use',
        descriptionUr: 'چھوٹے، گھریلو استعمال کے لیے',
        sortOrder: 3,
      },
    ],
  },
  {
    slug: 'potato',
    nameEn: 'Potato',
    nameUr: 'آلو',
    aliases: ['aloo', 'alu', 'potatoes', 'آلو'],
    grades: [
      {
        slug: 'big-smooth',
        nameEn: 'Big and smooth',
        nameUr: 'بڑے اور چکنے',
        descriptionEn: 'big and smooth skin',
        descriptionUr: 'بڑے اور چکنے چھلکے',
        sortOrder: 1,
      },
      {
        slug: 'medium',
        nameEn: 'Medium',
        nameUr: 'درمیانے',
        descriptionEn: 'medium size',
        descriptionUr: 'درمیانے سائز',
        sortOrder: 2,
      },
      {
        slug: 'small',
        nameEn: 'Small',
        nameUr: 'چھوٹے',
        descriptionEn: 'small size',
        descriptionUr: 'چھوٹے سائز',
        sortOrder: 3,
      },
    ],
  },
  {
    slug: 'okra',
    nameEn: 'Okra',
    nameUr: 'بھنڈی',
    aliases: ['bhindi', 'lady finger', 'ladyfinger', 'okra', 'بھنڈی'],
    grades: [
      {
        slug: 'small-tender',
        nameEn: 'Small and tender',
        nameUr: 'چھوٹی اور نرم',
        descriptionEn: 'small and tender',
        descriptionUr: 'چھوٹی اور نرم',
        sortOrder: 1,
      },
      {
        slug: 'medium',
        nameEn: 'Medium',
        nameUr: 'درمیانی',
        descriptionEn: 'medium size',
        descriptionUr: 'درمیانی سائز',
        sortOrder: 2,
      },
      {
        slug: 'large',
        nameEn: 'Large',
        nameUr: 'بڑی',
        descriptionEn: 'large size',
        descriptionUr: 'بڑی سائز',
        sortOrder: 3,
      },
    ],
  },
  {
    slug: 'brinjal',
    nameEn: 'Brinjal',
    nameUr: 'بینگن',
    aliases: ['baingan', 'bengan', 'eggplant', 'brinjal', 'بینگن'],
    grades: [
      {
        slug: 'long-thin',
        nameEn: 'Long and thin',
        nameUr: 'لمبے اور پتلے',
        descriptionEn: 'long and thin',
        descriptionUr: 'لمبے اور پتلے',
        sortOrder: 1,
      },
      {
        slug: 'round-big',
        nameEn: 'Round and big',
        nameUr: 'گول اور بڑے',
        descriptionEn: 'round and big',
        descriptionUr: 'گول اور بڑے',
        sortOrder: 2,
      },
      {
        slug: 'mixed',
        nameEn: 'Mixed',
        nameUr: 'ملے جلے',
        descriptionEn: 'mixed sizes and shapes',
        descriptionUr: 'ملی جلی سائز اور شکلیں',
        sortOrder: 3,
      },
    ],
  },
  {
    slug: 'spinach',
    nameEn: 'Spinach',
    nameUr: 'پالک',
    aliases: ['palak', 'spinach', 'پالک'],
    grades: [
      {
        slug: 'fresh-bunch',
        nameEn: 'Fresh bunches',
        nameUr: 'تازہ گڈیاں',
        descriptionEn: 'fresh green leaves',
        descriptionUr: 'تازہ سبز پتے',
        sortOrder: 1,
      },
      {
        slug: 'mixed',
        nameEn: 'Mixed leaves',
        nameUr: 'ملے جلے پتے',
        descriptionEn: 'mixed leaf sizes',
        descriptionUr: 'ملی جلی پتیاں',
        sortOrder: 2,
      },
      {
        slug: 'coarse',
        nameEn: 'Coarse',
        nameUr: 'موٹے پتے',
        descriptionEn: 'coarse, thicker leaves',
        descriptionUr: 'موٹے پتے',
        sortOrder: 3,
      },
    ],
  },
];

/** Structural checks the seed must always pass; used by tests and the seeder. */
export function findCropGrade(
  seed: readonly CropSeed[],
  cropSlug: string,
  gradeSlug: string,
): { crop: CropSeed; grade: CropGradeSeed } | undefined {
  const crop = seed.find((candidate) => candidate.slug === cropSlug);
  if (crop === undefined) return undefined;
  const grade = crop.grades.find((candidate) => candidate.slug === gradeSlug);
  return grade === undefined ? undefined : { crop, grade };
}

export function validateCropSeed(seed: readonly CropSeed[]): string[] {
  const problems: string[] = [];
  const cropSlugs = new Set<string>();

  for (const crop of seed) {
    if (!/^[a-z][a-z0-9-]*$/.test(crop.slug)) {
      problems.push(`crop slug "${crop.slug}" is not kebab-case`);
    }
    if (cropSlugs.has(crop.slug)) {
      problems.push(`duplicate crop slug "${crop.slug}"`);
    }
    cropSlugs.add(crop.slug);

    if (crop.nameEn.trim() === '' || crop.nameUr.trim() === '') {
      problems.push(`crop "${crop.slug}" is missing a name`);
    }
    if (crop.aliases.length === 0) {
      problems.push(`crop "${crop.slug}" has no aliases`);
    }
    if (crop.grades.length < 2 || crop.grades.length > 3) {
      problems.push(`crop "${crop.slug}" must have 2-3 grades`);
    }

    const gradeSlugs = new Set<string>();
    for (const grade of crop.grades) {
      if (!/^[a-z][a-z0-9-]*$/.test(grade.slug)) {
        problems.push(
          `grade slug "${grade.slug}" on "${crop.slug}" is not kebab-case`,
        );
      }
      if (gradeSlugs.has(grade.slug)) {
        problems.push(`duplicate grade "${grade.slug}" on "${crop.slug}"`);
      }
      gradeSlugs.add(grade.slug);

      if (
        grade.nameEn.trim() === '' ||
        grade.nameUr.trim() === '' ||
        grade.descriptionEn.trim() === '' ||
        grade.descriptionUr.trim() === ''
      ) {
        problems.push(
          `grade "${crop.slug}/${grade.slug}" is missing name or description`,
        );
      }
    }
  }

  return problems;
}
