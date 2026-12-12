/**
 * Pilot crop catalogue seed.
 *
 * PLACEHOLDER SCOPE: the pilot district and final crop list are still open in
 * the PRD (`docs/PRD.md` -> Open questions). This is a small, common-vegetable
 * set shaped exactly like the final seed so swapping it is a one-file change.
 *
 * Shape follows the core `Crop` model (`apps/api/prisma/schema.prisma`):
 * `id` is the stable slug, and `grades` is JSON of the form
 * `[{ code, descriptions: { en, ur } }]`. A farmer says a grade code, not a
 * database id, so codes are short ("A", "B", "C") and the descriptions are
 * plain words the voice agent can read back ("big, red and firm").
 *
 * Types live in `lib/` because the mandi importer needs the aliases too, and
 * modules must not import each other.
 */

export type CropGradeSeed = {
  /** Spoken grade code; unique within a crop. */
  code: string;
  descriptions: {
    en: string;
    ur: string;
    /** Punjabi/Saraiki wording, added once the voice team reviews it. */
    pa?: string;
  };
};

export type CropSeed = {
  /** Stable crop id; equals the slug used in URLs and mandi rows. */
  id: string;
  nameEn: string;
  nameUr: string;
  /** Words farmers actually say, for the voice agent's matcher. */
  aliases: readonly string[];
  grades: readonly CropGradeSeed[];
};

export const CROP_SEED: readonly CropSeed[] = [
  {
    id: 'tomato',
    nameEn: 'Tomato',
    nameUr: 'ٹماٹر',
    aliases: ['tamatar', 'tamater', 'tomatoes', 'ٹماٹر'],
    grades: [
      { code: 'A', descriptions: { en: 'big, red and firm', ur: 'بڑے، سرخ اور سخت' } },
      { code: 'B', descriptions: { en: 'medium size, mixed colour', ur: 'درمیانے سائز، ملے جلے رنگ' } },
      { code: 'C', descriptions: { en: 'small, soft, good for sauce', ur: 'چھوٹے، نرم، چٹنی کے لیے بہتر' } },
    ],
  },
  {
    id: 'onion',
    nameEn: 'Onion',
    nameUr: 'پیاز',
    aliases: ['piyaz', 'pyaz', 'onions', 'پیاز'],
    grades: [
      { code: 'A', descriptions: { en: 'big, firm and dry', ur: 'بڑے، سخت اور خشک' } },
      { code: 'B', descriptions: { en: 'medium size, dry skin', ur: 'درمیانے سائز، خشک چھلکا' } },
      { code: 'C', descriptions: { en: 'small, good for home use', ur: 'چھوٹے، گھریلو استعمال کے لیے' } },
    ],
  },
  {
    id: 'potato',
    nameEn: 'Potato',
    nameUr: 'آلو',
    aliases: ['aloo', 'alu', 'potatoes', 'آلو'],
    grades: [
      { code: 'A', descriptions: { en: 'big and smooth skin', ur: 'بڑے اور چکنے چھلکے' } },
      { code: 'B', descriptions: { en: 'medium size', ur: 'درمیانے سائز' } },
      { code: 'C', descriptions: { en: 'small size', ur: 'چھوٹے سائز' } },
    ],
  },
  {
    id: 'okra',
    nameEn: 'Okra',
    nameUr: 'بھنڈی',
    aliases: ['bhindi', 'lady finger', 'ladyfinger', 'okra', 'بھنڈی'],
    grades: [
      { code: 'A', descriptions: { en: 'small and tender', ur: 'چھوٹی اور نرم' } },
      { code: 'B', descriptions: { en: 'medium size', ur: 'درمیانی سائز' } },
      { code: 'C', descriptions: { en: 'large size', ur: 'بڑی سائز' } },
    ],
  },
  {
    id: 'brinjal',
    nameEn: 'Brinjal',
    nameUr: 'بینگن',
    aliases: ['baingan', 'bengan', 'eggplant', 'brinjal', 'بینگن'],
    grades: [
      { code: 'A', descriptions: { en: 'long and thin', ur: 'لمبے اور پتلے' } },
      { code: 'B', descriptions: { en: 'round and big', ur: 'گول اور بڑے' } },
      { code: 'C', descriptions: { en: 'mixed sizes and shapes', ur: 'ملی جلی سائز اور شکلیں' } },
    ],
  },
  {
    id: 'spinach',
    nameEn: 'Spinach',
    nameUr: 'پالک',
    aliases: ['palak', 'spinach', 'پالک'],
    grades: [
      { code: 'A', descriptions: { en: 'fresh green leaves', ur: 'تازہ سبز پتے' } },
      { code: 'B', descriptions: { en: 'mixed leaf sizes', ur: 'ملی جلی پتیاں' } },
      { code: 'C', descriptions: { en: 'coarse, thicker leaves', ur: 'موٹے پتے' } },
    ],
  },
];

export function findCropGrade(
  seed: readonly CropSeed[],
  cropId: string,
  gradeCode: string,
): { crop: CropSeed; grade: CropGradeSeed } | undefined {
  const crop = seed.find((candidate) => candidate.id === cropId);
  if (crop === undefined) return undefined;
  const grade = crop.grades.find((candidate) => candidate.code === gradeCode);
  return grade === undefined ? undefined : { crop, grade };
}

/** Structural checks the seed must always pass; used by tests and the seeder. */
export function validateCropSeed(seed: readonly CropSeed[]): string[] {
  const problems: string[] = [];
  const cropIds = new Set<string>();

  for (const crop of seed) {
    if (!/^[a-z][a-z0-9-]*$/.test(crop.id)) {
      problems.push(`crop id "${crop.id}" is not kebab-case`);
    }
    if (cropIds.has(crop.id)) {
      problems.push(`duplicate crop id "${crop.id}"`);
    }
    cropIds.add(crop.id);

    if (crop.nameEn.trim() === '' || crop.nameUr.trim() === '') {
      problems.push(`crop "${crop.id}" is missing a name`);
    }
    if (crop.aliases.length === 0) {
      problems.push(`crop "${crop.id}" has no aliases`);
    }
    if (crop.grades.length < 2 || crop.grades.length > 3) {
      problems.push(`crop "${crop.id}" must have 2-3 grades`);
    }

    const gradeCodes = new Set<string>();
    for (const grade of crop.grades) {
      if (!/^[A-Z0-9]{1,4}$/.test(grade.code)) {
        problems.push(`grade code "${grade.code}" on "${crop.id}" is not A-Z/0-9`);
      }
      if (gradeCodes.has(grade.code)) {
        problems.push(`duplicate grade "${grade.code}" on "${crop.id}"`);
      }
      gradeCodes.add(grade.code);

      if (
        grade.descriptions.en.trim() === '' ||
        grade.descriptions.ur.trim() === ''
      ) {
        problems.push(
          `grade "${crop.id}/${grade.code}" is missing an English or Urdu description`,
        );
      }
    }
  }

  return problems;
}
