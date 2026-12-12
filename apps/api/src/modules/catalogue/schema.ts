/**
 * Draft API contract for the catalogue endpoints. Move into `packages/shared`
 * by PR (see HANDOFF.md) before Wilayat builds the browse screens on it.
 *
 * Money stays integer paisa (`pricePerKgPaisa`) and weight integer grams
 * (`qtyAvailableG`); apps format them with the shared helpers.
 */
import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const listingQuerySchema = z.object({
  crop: z.string().min(1).max(64).optional(),
  priceMinPaisaPerKg: z.coerce.number().int().nonnegative().optional(),
  priceMaxPaisaPerKg: z.coerce.number().int().nonnegative().optional(),
  readyBy: isoDate.optional(),
  availableOn: isoDate.optional(),
  district: z.string().min(1).max(80).optional(),
  tehsil: z.string().min(1).max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  sort: z
    .enum(['newest', 'price_asc', 'price_desc', 'ready_soon'])
    .default('newest'),
});

export const listingCardSchema = z.object({
  listingId: z.string().min(1),
  farmerId: z.string().min(1),
  farmerName: z.string().min(1),
  village: z.string().nullable(),
  district: z.string().nullable(),
  verified: z.boolean(),
  cropSlug: z.string().min(1),
  cropNameEn: z.string().min(1),
  cropNameUr: z.string().min(1),
  gradeSlug: z.string().min(1),
  gradeNameEn: z.string().min(1),
  qtyAvailableG: z.number().int().positive(),
  pricePerKgPaisa: z.number().int().positive(),
  readyFrom: isoDate,
  availableUntil: isoDate,
  photoUrl: z.string().url().nullable(),
});

export const listingPageSchema = z.object({
  items: z.array(listingCardSchema),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(50),
  total: z.number().int().nonnegative(),
  hasMore: z.boolean(),
});

export const farmerParamsSchema = z.object({
  farmerId: z.string().min(1).max(64),
});

export const farmerShopSchema = z.object({
  farmer: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    village: z.string().nullable(),
    tehsil: z.string().nullable(),
    district: z.string().nullable(),
    verified: z.boolean(),
    phoneMasked: z.string().min(1),
    rating: z
      .object({ stars: z.number().min(0).max(5), count: z.number().int().min(0) })
      .nullable(),
    ordersCompleted: z.number().int().nonnegative(),
  }),
  crops: z.array(
    z.object({
      slug: z.string().min(1),
      nameEn: z.string().min(1),
      nameUr: z.string().min(1),
    }),
  ),
  listings: z.array(listingCardSchema),
});

export type ListingQueryDto = z.infer<typeof listingQuerySchema>;
export type ListingCard = z.infer<typeof listingCardSchema>;
export type FarmerShop = z.infer<typeof farmerShopSchema>;
