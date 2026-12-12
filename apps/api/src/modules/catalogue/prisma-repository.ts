/**
 * Read-only Prisma access for the catalogue (modules may read core tables).
 * Selects only public columns: never CNIC, wallet or transcripts.
 */
import type { FarmerShopRow, ListingQuery, ListingRow } from './query.ts';
import type { CatalogueRepository } from './service.ts';

const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const toDate = (s: string) => new Date(`${s}T00:00:00.000Z`);

const LISTING_SELECT = {
  id: true,
  farmerId: true,
  qtyAvailableG: true,
  pricePerKgPaisa: true,
  readyFrom: true,
  availableUntil: true,
  photoUrl: true,
  farmer: { select: { name: true, village: true, district: true, status: true } },
  crop: { select: { slug: true, nameEn: true, nameUr: true } },
  grade: { select: { slug: true, nameEn: true } },
} as const;

type ListingSelected = {
  id: string;
  farmerId: string;
  qtyAvailableG: number;
  pricePerKgPaisa: number;
  readyFrom: Date;
  availableUntil: Date;
  photoUrl: string | null;
  farmer: { name: string; village: string; district: string; status: string };
  crop: { slug: string; nameEn: string; nameUr: string };
  grade: { slug: string; nameEn: string };
};

/** Structural slice of the Prisma client, so this file never imports core. */
export type CatalogueDb = {
  listing: {
    findMany(args: unknown): Promise<ListingSelected[]>;
    count(args: unknown): Promise<number>;
  };
  farmer: { findUnique(args: unknown): Promise<unknown> };
};

function toRow(l: ListingSelected): ListingRow {
  return {
    id: l.id,
    farmerId: l.farmerId,
    farmerName: l.farmer.name,
    village: l.farmer.village,
    district: l.farmer.district,
    farmerVerified: l.farmer.status === 'verified',
    cropSlug: l.crop.slug,
    cropNameEn: l.crop.nameEn,
    cropNameUr: l.crop.nameUr,
    gradeSlug: l.grade.slug,
    gradeNameEn: l.grade.nameEn,
    qtyAvailableG: l.qtyAvailableG,
    pricePerKgPaisa: l.pricePerKgPaisa,
    readyFrom: isoDate(l.readyFrom),
    availableUntil: isoDate(l.availableUntil),
    photoUrl: l.photoUrl,
  };
}

function toPrismaWhere(where: ListingQuery['where']) {
  return {
    ...where,
    ...(where.readyFrom ? { readyFrom: { lte: toDate(where.readyFrom.lte) } } : {}),
    ...(where.availableUntil ? { availableUntil: { gte: toDate(where.availableUntil.gte) } } : {}),
  };
}

export function prismaCatalogueRepository(db: CatalogueDb): CatalogueRepository {
  return {
    async findListings(query) {
      const rows = await db.listing.findMany({
        where: toPrismaWhere(query.where),
        orderBy: query.orderBy,
        skip: query.skip,
        take: query.take,
        select: LISTING_SELECT,
      });
      return rows.map(toRow);
    },
    countListings(query) {
      return db.listing.count({ where: toPrismaWhere(query.where) });
    },
    async findFarmerShop(farmerId) {
      const f = (await db.farmer.findUnique({
        where: { id: farmerId },
        select: {
          id: true,
          name: true,
          village: true,
          tehsil: true,
          district: true,
          phone: true,
          status: true,
          crops: { select: { crop: { select: { slug: true, nameEn: true, nameUr: true } } } },
          listings: { where: { status: 'live' }, orderBy: { createdAt: 'desc' }, select: LISTING_SELECT },
        },
      })) as
        | (Omit<FarmerShopRow, 'verified' | 'rating' | 'ordersCompleted' | 'crops' | 'listings'> & {
            status: string;
            crops: { crop: FarmerShopRow['crops'][number] }[];
            listings: ListingSelected[];
          })
        | null;
      if (!f) return null;
      return {
        id: f.id,
        name: f.name,
        village: f.village,
        tehsil: f.tehsil,
        district: f.district,
        phone: f.phone,
        verified: f.status === 'verified',
        rating: null, // ratings table arrives in M3
        ordersCompleted: 0, // orders table arrives in M2
        crops: f.crops.map((c) => c.crop),
        listings: f.listings.map(toRow),
      };
    },
  };
}
