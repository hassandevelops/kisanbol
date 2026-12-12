import { ModuleError } from '../lib/errors.ts';
import {
  COLLECTION_POINT_SEED,
  type CollectionPointSeed,
} from './data.ts';

export type CollectionPointDto = {
  id: string;
  slug: string;
  name: string;
  district: string;
  tehsil: string;
  address: string;
  locationHint: string;
  openingHours: string;
};

export type CollectionPointFilter = {
  district?: string;
  tehsil?: string;
};

export function toCollectionPointDto(
  point: CollectionPointSeed,
): CollectionPointDto {
  return { id: point.slug, ...point };
}

export function filterCollectionPoints(
  points: readonly CollectionPointDto[],
  filter: CollectionPointFilter = {},
): CollectionPointDto[] {
  const district = filter.district?.toLocaleLowerCase();
  const tehsil = filter.tehsil?.toLocaleLowerCase();

  return points.filter((point) => {
    if (
      district !== undefined &&
      point.district.toLocaleLowerCase() !== district
    ) {
      return false;
    }
    if (tehsil !== undefined && point.tehsil.toLocaleLowerCase() !== tehsil) {
      return false;
    }
    return true;
  });
}

export function listCollectionPoints(
  seed: readonly CollectionPointSeed[] = COLLECTION_POINT_SEED,
  filter: CollectionPointFilter = {},
): CollectionPointDto[] {
  return filterCollectionPoints(seed.map(toCollectionPointDto), filter);
}

export function requireCollectionPoint(
  seed: readonly CollectionPointSeed[],
  idOrSlug: string,
): CollectionPointDto {
  const point = seed.find(
    (candidate) => candidate.slug === idOrSlug,
  );
  if (point === undefined) {
    throw new ModuleError(
      'collection_point_not_found',
      404,
      `No collection point with id "${idOrSlug}".`,
    );
  }
  return toCollectionPointDto(point);
}
