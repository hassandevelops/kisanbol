/**
 * Buyer-facing browse queries.
 *
 * Reads core tables only (`listings`, `farmers`, `crops`) and matches the
 * Prisma models in `apps/api/prisma/schema.prisma`. Never writes, never changes
 * order status or money.
 *
 * Distance: the core `Farmer` model has village/tehsil/district but no
 * coordinates, so distance is approximated by district/tehsil until issue #6
 * is decided. See HANDOFF.md.
 */
import { ModuleError } from '../lib/errors';

export const LISTING_SORTS = [
  'newest',
  'price_asc',
  'price_desc',
  'ready_soon',
] as const;

export type ListingSort = (typeof LISTING_SORTS)[number];

export type ListingFilters = {
  /** Crop id (= slug), e.g. "tomato". */
  cropId?: string;
  priceMinPaisaPerKg?: number;
  priceMaxPaisaPerKg?: number;
  /** Produce ready on or before this date. */
  readyBy?: string;
  /** Produce available on this date (readyFrom <= date <= availableUntil). */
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

/** Prisma `@db.Date` columns are compared at UTC midnight. */
export function dateAtUtc(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** Normalises a Prisma Date or ISO string to `YYYY-MM-DD` for the contract. */
export function toIsoDate(value: string | Date): string {
  return (value instanceof Date ? value.toISOString() : value).slice(0, 10);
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

  const cropId = readString(raw, 'crop');
  if (cropId !== undefined && !SLUG.test(cropId)) {
    problems.push('crop must be a lowercase id');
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
    cropId,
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

/** Structural Prisma `where` for the listings table. */
export type ListingQuery = {
  where: {
    status: 'live';
    cropId?: string;
    qtyAvailableG: { gt: number };
    pricePerKgPaisa?: { gte?: number; lte?: number };
    readyFrom?: { lte: Date };
    availableUntil?: { gte: Date };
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

  if (filters.cropId !== undefined) {
    where.cropId = filters.cropId;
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

  // Show produce still available on the reference date, ready by the earliest
  // date the buyer asked for. Expired listings never appear.
  const referenceDate = filters.availableOn ?? today;
  where.availableUntil = { gte: dateAtUtc(referenceDate) };

  const readyLimits = [filters.readyBy, filters.availableOn].filter(
    (value): value is string => value !== undefined,
  );
  if (readyLimits.length > 0) {
    where.readyFrom = { lte: dateAtUtc([...readyLimits].sort()[0]!) };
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

/**
 * The row the repository must select. It is exactly the fields the card needs,
 * with the two relations joined; no CNIC, wallet or source call data.
 */
export type ListingRow = {
  id: string;
  cropId: string;
  grade: string;
  qtyAvailableG: number;
  pricePerKgPaisa: number;
  readyFrom: string | Date;
  availableUntil: string | Date;
  farmer: {
    id: string;
    name: string;
    village: string;
    district: string;
    status: string;
  };
  crop: { nameEn: string; nameUr: string };
};

export type ListingCardDto = {
  listingId: string;
  farmerId: string;
  farmerName: string;
  village: string;
  district: string;
  verified: boolean;
  cropId: string;
  cropNameEn: string;
  cropNameUr: string;
  grade: string;
  qtyAvailableG: number;
  pricePerKgPaisa: number;
  readyFrom: string;
  availableUntil: string;
};

/**
 * Presentation mapping only. Money stays integer paisa and weight integer
 * grams; the apps format them with the shared helpers (Wilayat's rule).
 */
export function toListingCard(row: ListingRow): ListingCardDto {
  return {
    listingId: row.id,
    farmerId: row.farmer.id,
    farmerName: row.farmer.name,
    village: row.farmer.village,
    district: row.farmer.district,
    verified: row.farmer.status === 'verified',
    cropId: row.cropId,
    cropNameEn: row.crop.nameEn,
    cropNameUr: row.crop.nameUr,
    grade: row.grade,
    qtyAvailableG: row.qtyAvailableG,
    pricePerKgPaisa: row.pricePerKgPaisa,
    readyFrom: toIsoDate(row.readyFrom),
    availableUntil: toIsoDate(row.availableUntil),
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
  village: string;
  tehsil: string;
  district: string;
  phone: string;
  status: string;
  /** Aggregates from core tables that exist later; null until then. */
  rating: { stars: number; count: number } | null;
  ordersCompleted: number;
  crops: Array<{ id: string; nameEn: string; nameUr: string }>;
  listings: ListingRow[];
};

export type FarmerShopDto = {
  farmer: {
    id: string;
    name: string;
    village: string;
    tehsil: string;
    district: string;
    verified: boolean;
    phoneMasked: string;
    rating: { stars: number; count: number } | null;
    ordersCompleted: number;
  };
  crops: Array<{ id: string; nameEn: string; nameUr: string }>;
  listings: ListingCardDto[];
};
