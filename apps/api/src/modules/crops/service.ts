/**
 * Crop DTOs.
 *
 * The shape mirrors the core `Crop` model exactly (`id`, `nameEn`, `nameUr`,
 * `grades` JSON), so the API can pass rows through without inventing fields the
 * database does not have.
 */
import { CROP_SEED, type CropGradeSeed, type CropSeed } from './data';
import { resolveCropByText } from '../lib/crop-matching';
import { ModuleError } from '../lib/errors';

export type CropGradeDto = {
  code: string;
  descriptions: { en: string; ur: string; pa?: string };
};

export type CropDto = {
  /** Stable crop id, e.g. "tomato". This is also the URL slug. */
  id: string;
  nameEn: string;
  nameUr: string;
  grades: CropGradeDto[];
};

function toGradeDto(grade: CropGradeSeed): CropGradeDto {
  return {
    code: grade.code,
    descriptions: {
      en: grade.descriptions.en,
      ur: grade.descriptions.ur,
      ...(grade.descriptions.pa === undefined
        ? {}
        : { pa: grade.descriptions.pa }),
    },
  };
}

export function toCropDto(crop: CropSeed): CropDto {
  return {
    id: crop.id,
    nameEn: crop.nameEn,
    nameUr: crop.nameUr,
    grades: crop.grades.map(toGradeDto),
  };
}

export function listCrops(seed: readonly CropSeed[] = CROP_SEED): CropDto[] {
  return seed.map(toCropDto);
}

export function findCrop(
  seed: readonly CropSeed[],
  id: string,
): CropDto | undefined {
  const crop = seed.find((candidate) => candidate.id === id);
  return crop === undefined ? undefined : toCropDto(crop);
}

export function requireCrop(seed: readonly CropSeed[], id: string): CropDto {
  const crop = findCrop(seed, id);
  if (crop === undefined) {
    throw new ModuleError('crop_not_found', 404, `No crop with id "${id}".`);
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
