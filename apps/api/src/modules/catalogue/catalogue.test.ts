import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  buildListingQuery,
  dateAtUtc,
  normaliseListingFilters,
  toIsoDate,
  toListingCard,
  type FarmerShopRow,
  type ListingRow,
} from './query';
import { createCatalogueService, type CatalogueRepository } from './service';
import { ModuleError } from '../lib/errors';

function filters(raw: Record<string, unknown> = {}) {
  return normaliseListingFilters(raw);
}

function row(overrides: Partial<ListingRow> = {}): ListingRow {
  return {
    id: 'listing-1',
    cropId: 'tomato',
    grade: 'A',
    qtyAvailableG: 500_000,
    pricePerKgPaisa: 9_000,
    readyFrom: '2026-12-13T00:00:00.000Z',
    availableUntil: '2026-12-20T00:00:00.000Z',
    farmer: {
      id: 'farmer-1',
      name: 'Allah Ditta',
      village: 'Basti Malook',
      district: 'Multan',
      status: 'verified',
    },
    crop: { nameEn: 'Tomato', nameUr: 'ٹماٹر' },
    ...overrides,
  };
}

function repository(
  overrides: Partial<CatalogueRepository> = {},
): CatalogueRepository {
  return {
    async findListings() {
      return [row()];
    },
    async countListings() {
      return 1;
    },
    async findFarmerShop() {
      return null;
    },
    ...overrides,
  };
}

test('filters default to page 1, 20 per page, newest first', () => {
  const parsed = filters();
  assert.equal(parsed.page, 1);
  assert.equal(parsed.pageSize, 20);
  assert.equal(parsed.sort, 'newest');
  assert.equal(parsed.cropId, undefined);
});

test('page size is clamped and pages are validated', () => {
  assert.equal(filters({ pageSize: '500' }).pageSize, 50);
  assert.equal(filters({ pageSize: '5', page: '3' }).page, 3);
  assert.throws(() => filters({ page: '0' }), ModuleError);
});

test('invalid filter combinations are rejected with details', () => {
  const cases: Array<Record<string, unknown>> = [
    { sort: 'cheapest' },
    { priceMinPaisaPerKg: '9000', priceMaxPaisaPerKg: '1000' },
    { priceMinPaisaPerKg: '-1' },
    { readyBy: '2026-02-31' },
    { availableOn: '12/12/2026' },
    { crop: 'Tomato!' },
  ];

  for (const raw of cases) {
    assert.throws(
      () => filters(raw),
      (error: unknown) =>
        error instanceof ModuleError &&
        error.code === 'invalid_filters' &&
        error.details.length > 0,
      JSON.stringify(raw),
    );
  }
});

test('default query hides expired produce and only shows live stock', () => {
  const query = buildListingQuery(filters(), '2026-12-12');
  assert.equal(query.where.status, 'live');
  assert.deepEqual(query.where.qtyAvailableG, { gt: 0 });
  assert.deepEqual(query.where.availableUntil, {
    gte: dateAtUtc('2026-12-12'),
  });
  assert.deepEqual(query.orderBy, [{ createdAt: 'desc' }, { id: 'asc' }]);
  assert.equal(query.skip, 0);
  assert.equal(query.take, 20);
});

test('price, crop, district and tehsil filters map to the where clause', () => {
  const query = buildListingQuery(
    filters({
      crop: 'tomato',
      priceMinPaisaPerKg: '5000',
      priceMaxPaisaPerKg: '12000',
      district: 'Multan',
      tehsil: 'Shujabad',
    }),
    '2026-12-12',
  );

  assert.equal(query.where.cropId, 'tomato');
  assert.deepEqual(query.where.pricePerKgPaisa, {
    gte: 5000,
    lte: 12000,
  });
  assert.deepEqual(query.where.farmer, {
    district: { equals: 'Multan', mode: 'insensitive' },
    tehsil: { equals: 'Shujabad', mode: 'insensitive' },
  });
});

test('readyBy and availableOn use the listing availability window', () => {
  const ready = buildListingQuery(
    filters({ readyBy: '2026-12-15' }),
    '2026-12-12',
  );
  assert.deepEqual(ready.where.readyFrom, { lte: dateAtUtc('2026-12-15') });
  assert.deepEqual(ready.where.availableUntil, {
    gte: dateAtUtc('2026-12-12'),
  });

  const available = buildListingQuery(
    filters({ availableOn: '2026-12-18' }),
    '2026-12-12',
  );
  assert.deepEqual(available.where.readyFrom, { lte: dateAtUtc('2026-12-18') });
  assert.deepEqual(available.where.availableUntil, {
    gte: dateAtUtc('2026-12-18'),
  });

  const both = buildListingQuery(
    filters({ readyBy: '2026-12-15', availableOn: '2026-12-18' }),
    '2026-12-12',
  );
  assert.deepEqual(both.where.readyFrom, { lte: dateAtUtc('2026-12-15') });
  assert.deepEqual(both.where.availableUntil, {
    gte: dateAtUtc('2026-12-18'),
  });
});

test('sorting and pagination map to orderBy, skip and take', () => {
  const cheap = buildListingQuery(
    filters({ sort: 'price_asc', page: '3', pageSize: '10' }),
    '2026-12-12',
  );
  assert.deepEqual(cheap.orderBy[0], { pricePerKgPaisa: 'asc' });
  assert.equal(cheap.skip, 20);
  assert.equal(cheap.take, 10);

  const soon = buildListingQuery(filters({ sort: 'ready_soon' }), '2026-12-12');
  assert.deepEqual(soon.orderBy[0], { readyFrom: 'asc' });
});

test('listing cards contain paisa/grams only, never a phone or photo', () => {
  const card = toListingCard(row());
  assert.equal(card.pricePerKgPaisa, 9_000);
  assert.equal(card.qtyAvailableG, 500_000);
  assert.equal(card.verified, true);
  assert.equal(card.readyFrom, '2026-12-13');
  assert.equal('phone' in card, false);
  assert.equal('pricePerKgPkr' in card, false);
  assert.equal('photoUrl' in card, false);
});

test('dates normalise from both Prisma Dates and ISO strings', () => {
  assert.equal(toIsoDate(dateAtUtc('2026-12-13')), '2026-12-13');
  assert.equal(toIsoDate('2026-12-13T00:00:00.000Z'), '2026-12-13');
});

test('browse returns pagination metadata and maps rows', async () => {
  const service = createCatalogueService(
    repository({
      async findListings() {
        return [row(), row({ id: 'listing-2' })];
      },
      async countListings() {
        return 25;
      },
    }),
  );

  const page = await service.browse(filters({ page: '1', pageSize: '2' }));
  assert.equal(page.items.length, 2);
  assert.equal(page.total, 25);
  assert.equal(page.hasMore, true);

  const last = await service.browse(filters({ page: '13', pageSize: '2' }));
  assert.equal(last.hasMore, false);
});

test('browse turns repository failures into a soft 503', async () => {
  const service = createCatalogueService(
    repository({
      async findListings() {
        throw new Error('db down');
      },
    }),
  );

  await assert.rejects(
    () => service.browse(filters()),
    (error: unknown) =>
      error instanceof ModuleError &&
      error.code === 'catalogue_unavailable' &&
      error.statusCode === 503,
  );
});

test('farmer shop masks the phone and keeps the public fields', async () => {
  const shopRow: FarmerShopRow = {
    id: 'farmer-1',
    name: 'Allah Ditta',
    village: 'Basti Malook',
    tehsil: 'Shujabad',
    district: 'Multan',
    phone: '+923001234567',
    status: 'verified',
    rating: null,
    ordersCompleted: 0,
    crops: [{ id: 'tomato', nameEn: 'Tomato', nameUr: 'ٹماٹر' }],
    listings: [row()],
  };

  const service = createCatalogueService(
    repository({
      async findFarmerShop() {
        return shopRow;
      },
    }),
  );

  const shop = await service.farmerShop('farmer-1');
  assert.equal(shop.farmer.phoneMasked, '+92*******567');
  assert.equal(JSON.stringify(shop).includes('+923001234567'), false);
  assert.equal(shop.farmer.verified, true);
  assert.equal(shop.listings[0]?.pricePerKgPaisa, 9_000);
});

test('unknown farmer is a typed 404', async () => {
  const service = createCatalogueService(repository());
  await assert.rejects(
    () => service.farmerShop('missing'),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'farmer_not_found',
  );
});
