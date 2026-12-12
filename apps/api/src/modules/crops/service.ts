import { CROP_SEED, type CropSeed } from './data.ts';
import { resolveCropByText } from '../lib/crop-matching.ts';
import { ModuleError } from '../lib/errors.ts';

export type CropGradeDto = {
  slug: string;
  nameEn: string;
  nameUr: string;
  descriptionEn: string;
  descriptionUr: string;
  sortOrder: number;
};

export type CropDto = {
  /** Stable public id. Equals the slug until Hassan's crop table supplies UUIDs. */
  id: string;
  slug: string;
  nameEn: string;
  nameUr: string;
  grades: CropGradeDto[];
};

export function toCropDto(crop: CropSeed): CropDto {
  return {
    id: crop.slug,
    slug: crop.slug,
    nameEn: crop.nameEn,
    nameUr: crop.nameUr,
    grades: crop.grades
      .map((grade) => ({
        slug: grade.slug,
        nameEn: grade.nameEn,
        nameUr: grade.nameUr,
        descriptionEn: grade.descriptionEn,
        descriptionUr: grade.descriptionUr,
        sortOrder: grade.sortOrder,
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

export function listCrops(seed: readonly CropSeed[] = CROP_SEED): CropDto[] {
  return seed.map(toCropDto);
}

export function findCrop(
  seed: readonly CropSeed[],
  slugOrId: string,
): CropDto | undefined {
  const crop = seed.find(
    (candidate) =>
      candidate.slug === slugOrId || toCropDto(candidate).id === slugOrId,
  );
  return crop === undefined ? undefined : toCropDto(crop);
}

export function requireCrop(
  seed: readonly CropSeed[],
  slugOrId: string,
): CropDto {
  const crop = findCrop(seed, slugOrId);
  if (crop === undefined) {
    throw new ModuleError(
      'crop_not_found',
      404,
      `No crop with id "${slugOrId}".`,
    );
  }
  return crop;
}

/**
 * Best-effort map from a spoken phrase to a crop. The voice agent uses this to
 * turn "mujhe tamatar bechna hai" into the tomato crop before saving a listing.
 */
export function matchCrop(
  seed: readonly CropSeed[],
  utterance: string,
): CropDto | undefined {
  const crop = resolveCropByText(seed, utterance);
  return crop === undefined ? undefined : toCropDto(crop);
}
