/**
 * Buyer-facing browse queries.
 *
 * Reads core tables only (listings, farmers, crops). Never writes, never
 * changes order status or money.
 *
 * Distance: TECH_SPEC's `farmers` table has no coordinates yet, so distance is
 * approximated by district/tehsil until Hassan adds a location point. This is
 * recorded in HANDOFF.md.
 */
import { ModuleError } from '../lib/errors.ts';

export const LISTING_SORTS = [
  'newest',
  'price_asc',
  'price_desc',
  'ready_soon',
] as const;

export type ListingSort = (typeof LISTING_SORTS)[number];

export type ListingFilters = {
  cropSlug?: string;
  priceMinPaisaPerKg?: number;
  priceMaxPaisaPerKg?: number;
  /** Produce ready on or before this date. */
  readyBy?: string;
  /** Produce available on this date (ready_from <= date <= available_until). */
  availableOn?: string;
  district?: string;
  tehsil?: string;
  page: number;
  pageSize: number;
  sort: ListingSort;
};

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 50;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9-]{1,64}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month! - 1 &&
    date.getUTCDate() === day
  );
}

function pick(raw: Record<string, unknown>, key: string): unknown {
  const value = raw[key];
  return Array.isArray(value) ? value[value.length - 1] : value;
}

function readString(
  raw: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = pick(raw, key);
  if (value === undefined || value === null) return undefined;
  const text = String(value).trim();
  return text === '' ? undefined : text;
}

function readInteger(
  raw: Record<string, unknown>,
  key: string,
  problems: string[],
  minimum: number,
): number | undefined {
  const text = readString(raw, key);
  if (text === undefined) return undefined;
  if (!/^\d+$/.test(text)) {
    problems.push(`${key} must be a whole number`);
    return undefined;
  }
  const value = Number(text);
  if (value < minimum) {
    problems.push(`${key} must be at least ${minimum}`);
    return undefined;
  }
  return value;
}

export function normaliseListingFilters(
  raw: Record<string, unknown>,
): ListingFilters {
  const problems: string[] = [];

  const cropSlug = readString(raw, 'crop');
  if (cropSlug !== undefined && !SLUG.test(cropSlug)) {
    problems.push('crop must be a lowercase slug');
  }

  const priceMinPaisaPerKg = readInteger(
    raw,
    'priceMinPaisaPerKg',
    problems,
    0,
  );
  const priceMaxPaisaPerKg = readInteger(
    raw,
    'priceMaxPaisaPerKg',
    problems,
    0,
  );
  if (
    priceMinPaisaPerKg !== undefined &&
    priceMaxPaisaPerKg !== undefined &&
    priceMinPaisaPerKg > priceMaxPaisaPerKg
  ) {
    problems.push('priceMinPaisaPerKg must not exceed priceMaxPaisaPerKg');
  }

  const readyBy = readString(raw, 'readyBy');
  if (readyBy !== undefined && !isIsoDate(readyBy)) {
    problems.push('readyBy must be YYYY-MM-DD');
  }

  const availableOn = readString(raw, 'availableOn');
  if (availableOn !== undefined && !isIsoDate(availableOn)) {
    problems.push('availableOn must be YYYY-MM-DD');
  }

  const district = readString(raw, 'district');
  if (district !== undefined && district.length > 80) {
    problems.push('district is too long');
  }

  const tehsil = readString(raw, 'tehsil');
  if (tehsil !== undefined && tehsil.length > 80) {
    problems.push('tehsil is too long');
  }

  const sortText = readString(raw, 'sort') ?? 'newest';
  if (!(LISTING_SORTS as readonly string[]).includes(sortText)) {
    problems.push(`sort must be one of: ${LISTING_SORTS.join(', ')}`);
  }

  const page = readInteger(raw, 'page', problems, 1) ?? 1;
  const requestedPageSize = readInteger(raw, 'pageSize', problems, 1);
  const pageSize = Math.min(requestedPageSize ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);

  if (problems.length > 0) {
    throw new ModuleError(
      'invalid_filters',
      400,
      'Invalid listing filters.',
      problems,
    );
  }

  return {
    cropSlug,
    priceMinPaisaPerKg,
    priceMaxPaisaPerKg,
    readyBy,
    availableOn,
    district,
    tehsil,
    page,
    pageSize,
    sort: sortText as ListingSort,
  };
}

export type ListingQuery = {
  where: {
    status: 'live';
    crop?: { slug: string };
    qtyAvailableG: { gt: number };
    pricePerKgPaisa?: { gte?: number; lte?: number };
    readyFrom?: { lte: string };
    availableUntil?: { gte: string };
    farmer?: {
      district?: { equals: string; mode: 'insensitive' };
      tehsil?: { equals: string; mode: 'insensitive' };
    };
  };
  orderBy: Record<string, 'asc' | 'desc'>[];
  skip: number;
  take: number;
};

export function buildListingQuery(
  filters: ListingFilters,
  today: string,
): ListingQuery {
  const where: ListingQuery['where'] = {
    status: 'live',
    qtyAvailableG: { gt: 0 },
  };

  if (filters.cropSlug !== undefined) {
    where.crop = { slug: filters.cropSlug };
  }

  if (
    filters.priceMinPaisaPerKg !== undefined ||
    filters.priceMaxPaisaPerKg !== undefined
  ) {
    where.pricePerKgPaisa = {};
    if (filters.priceMinPaisaPerKg !== undefined) {
      where.pricePerKgPaisa.gte = filters.priceMinPaisaPerKg;
    }
    if (filters.priceMaxPaisaPerKg !== undefined) {
      where.pricePerKgPaisa.lte = filters.priceMaxPaisaPerKg;
    }
  }

  if (filters.readyBy !== undefined) {
    where.readyFrom = { lte: filters.readyBy };
  }

  // Show produce that is still available on the reference date, and ready by
  // the earliest date the buyer asked for. Expired listings never appear.
  const referenceDate = filters.availableOn ?? today;
  where.availableUntil = { gte: referenceDate };

  const readyLimits = [filters.readyBy, filters.availableOn].filter(
    (value): value is string => value !== undefined,
  );
  if (readyLimits.length > 0) {
    where.readyFrom = { lte: [...readyLimits].sort()[0]! };
  }

  const farmer: NonNullable<ListingQuery['where']['farmer']> = {};
  if (filters.district !== undefined) {
    farmer.district = { equals: filters.district, mode: 'insensitive' };
  }
  if (filters.tehsil !== undefined) {
    farmer.tehsil = { equals: filters.tehsil, mode: 'insensitive' };
  }
  if (Object.keys(farmer).length > 0) where.farmer = farmer;

  const orderBy: Record<string, 'asc' | 'desc'>[] =
    filters.sort === 'price_asc'
      ? [{ pricePerKgPaisa: 'asc' }, { id: 'asc' }]
      : filters.sort === 'price_desc'
        ? [{ pricePerKgPaisa: 'desc' }, { id: 'asc' }]
        : filters.sort === 'ready_soon'
          ? [{ readyFrom: 'asc' }, { id: 'asc' }]
          : [{ createdAt: 'desc' }, { id: 'asc' }];

  return {
    where,
    orderBy,
    skip: (filters.page - 1) * filters.pageSize,
    take: filters.pageSize,
  };
}

/** Row shape the repository must select; see HANDOFF for the Prisma query. */
export type ListingRow = {
  id: string;
  farmerId: string;
  farmerName: string;
  village: string | null;
  district: string | null;
  farmerVerified: boolean;
  cropSlug: string;
  cropNameEn: string;
  cropNameUr: string;
  gradeSlug: string;
  gradeNameEn: string;
  qtyAvailableG: number;
  pricePerKgPaisa: number;
  readyFrom: string;
  availableUntil: string;
  photoUrl: string | null;
};

export type ListingCardDto = {
  listingId: string;
  farmerId: string;
  farmerName: string;
  village: string | null;
  district: string | null;
  verified: boolean;
  cropSlug: string;
  cropNameEn: string;
  cropNameUr: string;
  gradeSlug: string;
  gradeNameEn: string;
  qtyAvailableG: number;
  pricePerKgPaisa: number;
  readyFrom: string;
  availableUntil: string;
  photoUrl: string | null;
};

/**
 * Presentation mapping only. Money stays integer paisa and weight integer
 * grams; the apps format them with the shared helpers (Wilayat's rule).
 */
export function toListingCard(row: ListingRow): ListingCardDto {
  return {
    listingId: row.id,
    farmerId: row.farmerId,
    farmerName: row.farmerName,
    village: row.village,
    district: row.district,
    verified: row.farmerVerified,
    cropSlug: row.cropSlug,
    cropNameEn: row.cropNameEn,
    cropNameUr: row.cropNameUr,
    gradeSlug: row.gradeSlug,
    gradeNameEn: row.gradeNameEn,
    qtyAvailableG: row.qtyAvailableG,
    pricePerKgPaisa: row.pricePerKgPaisa,
    readyFrom: row.readyFrom,
    availableUntil: row.availableUntil,
    photoUrl: row.photoUrl,
  };
}

export function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export type FarmerShopRow = {
  id: string;
  name: string;
  village: string | null;
  tehsil: string | null;
  district: string | null;
  phone: string;
  verified: boolean;
  rating: { stars: number; count: number } | null;
  ordersCompleted: number;
  crops: Array<{ slug: string; nameEn: string; nameUr: string }>;
  listings: ListingRow[];
};

export type FarmerShopDto = {
  farmer: {
    id: string;
    name: string;
    village: string | null;
    tehsil: string | null;
    district: string | null;
    verified: boolean;
    phoneMasked: string;
    rating: { stars: number; count: number } | null;
    ordersCompleted: number;
  };
  crops: Array<{ slug: string; nameEn: string; nameUr: string }>;
  listings: ListingCardDto[];
};
