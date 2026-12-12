/**
 * Catalogue service: browses live listings and reads a farmer's public shop.
 *
 * Never returns a full phone number, CNIC or wallet; the farmer page gets a
 * masked phone only because ops support needs to recognise the account.
 */
import { ModuleError } from '../lib/errors';
import { maskPhone } from '../lib/privacy';
import {
  buildListingQuery,
  todayIso,
  toListingCard,
  type FarmerShopDto,
  type FarmerShopRow,
  type ListingCardDto,
  type ListingFilters,
  type ListingQuery,
  type ListingRow,
} from './query';

export interface CatalogueRepository {
  findListings(query: ListingQuery): Promise<ListingRow[]>;
  countListings(query: ListingQuery): Promise<number>;
  findFarmerShop(farmerId: string): Promise<FarmerShopRow | null>;
}

export type BrowseResult = {
  items: ListingCardDto[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
};

export type CatalogueService = {
  browse(filters: ListingFilters): Promise<BrowseResult>;
  farmerShop(farmerId: string): Promise<FarmerShopDto>;
};

export function createCatalogueService(
  repo: CatalogueRepository,
): CatalogueService {
  return {
    async browse(filters) {
      const query: ListingQuery = buildListingQuery(filters, todayIso());

      try {
        const [rows, total] = await Promise.all([
          repo.findListings(query),
          repo.countListings(query),
        ]);

        return {
          items: rows.map(toListingCard),
          page: filters.page,
          pageSize: filters.pageSize,
          total,
          hasMore: filters.page * filters.pageSize < total,
        };
      } catch {
        throw new ModuleError(
          'catalogue_unavailable',
          503,
          'Catalogue is temporarily unavailable.',
        );
      }
    },

    async farmerShop(farmerId) {
      let row: FarmerShopRow | null;
      try {
        row = await repo.findFarmerShop(farmerId);
      } catch {
        throw new ModuleError(
          'catalogue_unavailable',
          503,
          'Catalogue is temporarily unavailable.',
        );
      }

      if (row === null) {
        throw new ModuleError('farmer_not_found', 404, 'Farmer not found.');
      }

      return {
        farmer: {
          id: row.id,
          name: row.name,
          village: row.village,
          tehsil: row.tehsil,
          district: row.district,
          verified: row.status === 'verified',
          phoneMasked: maskPhone(row.phone),
          rating: row.rating,
          ordersCompleted: row.ordersCompleted,
        },
        crops: row.crops,
        listings: row.listings.map(toListingCard),
      };
    },
  };
}
