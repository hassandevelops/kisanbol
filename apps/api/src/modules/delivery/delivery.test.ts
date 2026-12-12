import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PILOT_DELIVERY_RATES,
  chooseRoute,
  quoteDeliveryFee,
  type DeliveryRates,
} from './fee.ts';
import {
  createBykeaProvider,
  createManualProvider,
  createProviderRegistry,
  type BykeaTransport,
  type DeliveryProviders,
} from './provider.ts';
import {
  createDeliveryService,
  validateScheduleInput,
  type DeliveryRecord,
  type DeliveryRepository,
  type ScheduleDeliveryInput,
} from './service.ts';
import { ModuleError } from '../lib/errors.ts';
import type { CoreOrderActions } from '../lib/core-services.ts';

const NOW = new Date('2026-12-12T06:00:00.000Z');
const now = () => NOW;

function deliveryInput(
  overrides: Partial<ScheduleDeliveryInput> = {},
): ScheduleDeliveryInput {
  return {
    orderId: 'order-1',
    qtyG: 5_000,
    pickupAt: '2026-12-13T02:00:00.000Z',
    pickup: {
      name: 'Allah Ditta',
      phone: '+923001234567',
      address: 'Basti Malook, Multan',
    },
    dropoff: {
      name: 'Ayesha Kirana',
      phone: '+923211234567',
      address: 'Gulgasht, Multan',
    },
    distanceKm: 10,
    ...overrides,
  };
}

function repository(overrides: Partial<DeliveryRepository> = {}) {
  const saved: DeliveryRecord[] = [];
  const statuses: Array<{ id: string; status: string }> = [];
  const repo: DeliveryRepository & { saved: DeliveryRecord[]; statuses: typeof statuses } = {
    async save(record) {
      saved.push(record);
    },
    async findByOrderId() {
      return null;
    },
    async updateStatus(id, status) {
      statuses.push({ id, status });
    },
    ...overrides,
    saved,
    statuses,
  };
  return repo;
}

function orders(overrides: Partial<CoreOrderActions> = {}) {
  const calls: unknown[] = [];
  const actions: CoreOrderActions = {
    async schedulePickup(input) {
      calls.push(input);
    },
    async markPickedUp() {},
    ...overrides,
  };
  return { actions, calls };
}

test('route choice: bulk goes C, short hop A, otherwise B', () => {
  assert.equal(chooseRoute({ qtyG: 200_000 }), 'C');
  assert.equal(chooseRoute({ qtyG: 10_000, distanceKm: 12 }), 'A');
  assert.equal(chooseRoute({ qtyG: 10_000, distanceKm: 80 }), 'B');
  assert.equal(chooseRoute({ qtyG: 10_000 }), 'B');
  assert.throws(() => chooseRoute({ qtyG: 0 }), ModuleError);
  assert.throws(() => chooseRoute({ qtyG: 1_000, distanceKm: 501 }), ModuleError);
});

test('quote adds base, distance and weight, rounded to Rs 5', () => {
  const quote = quoteDeliveryFee(
    { qtyG: 5_000, distanceKm: 10, route: 'A' },
    { now },
  );

  assert.equal(quote.basePaisa, 15_000);
  assert.equal(quote.distancePaisa, 40_000);
  assert.equal(quote.weightPaisa, 1_500);
  assert.equal(quote.feePaisa, 56_500);
  assert.equal(quote.distanceEstimated, false);
  assert.equal(quote.minimumApplied, false);
});

test('missing distance is flagged and uses the route default', () => {
  const quote = quoteDeliveryFee({ qtyG: 100_000, route: 'B' }, { now });
  assert.equal(quote.distanceEstimated, true);
  assert.equal(
    quote.distanceKmUsed,
    PILOT_DELIVERY_RATES.assumedDistanceKm.B,
  );
  assert.equal(quote.feePaisa, 120_000);
});

test('early-morning slot adds a surcharge; the minimum fee floor applies', () => {
  const early = quoteDeliveryFee(
    { qtyG: 1_000, distanceKm: 0, route: 'A', timeSlot: 'early_morning' },
    { now },
  );
  assert.equal(early.surchargePaisa, 10_000);

  const cheapRates: DeliveryRates = {
    ...PILOT_DELIVERY_RATES,
    basePaisa: { A: 100, B: 100, C: 100 },
    perKmPaisa: { A: 0, B: 0, C: 0 },
    perKgPaisa: { A: 0, B: 0, C: 0 },
    minimumFeePaisa: 15_000,
  };
  const floored = quoteDeliveryFee(
    { qtyG: 1_000, distanceKm: 0, route: 'A' },
    { rates: cheapRates, now },
  );
  assert.equal(floored.feePaisa, 15_000);
  assert.equal(floored.minimumApplied, true);
});

test('Bykea is quoted only for small route-A parcels when enabled', () => {
  const small = { qtyG: 5_000, distanceKm: 10 } as const;
  assert.equal(
    quoteDeliveryFee(small, { now, bykeaEnabled: false }).provider,
    'manual',
  );
  assert.equal(
    quoteDeliveryFee(small, { now, bykeaEnabled: true }).provider,
    'bykea',
  );
  assert.equal(
    quoteDeliveryFee({ qtyG: 50_000, distanceKm: 10 }, { now, bykeaEnabled: true })
      .provider,
    'manual',
    'too heavy for a Bykea parcel',
  );
});

test('manual provider keeps the reference ops entered', async () => {
  const booking = await createManualProvider(now).book({
    orderId: 'order-1',
    route: 'A',
    qtyG: 5_000,
    feePaisa: 56_500,
    pickupAt: '2026-12-13T02:00:00.000Z',
    pickup: { name: 'a', phone: '+923001234567', address: 'x' },
    dropoff: { name: 'b', phone: '+923211234567', address: 'y' },
    externalRef: 'BYKEA-123',
    trackingUrl: 'https://track.example/BYKEA-123',
  });

  assert.equal(booking.externalRef, 'BYKEA-123');
  assert.equal(booking.trackingUrl, 'https://track.example/BYKEA-123');
  assert.equal(booking.bookedAt, NOW.toISOString());
});

test('Bykea without a transport is a soft 503, never a crash', async () => {
  const provider = createBykeaProvider(null, now);
  await assert.rejects(
    () =>
      provider.book({
        orderId: 'order-1',
        route: 'A',
        qtyG: 5_000,
        feePaisa: 56_500,
        pickupAt: '2026-12-13T02:00:00.000Z',
        pickup: { name: 'a', phone: '+923001234567', address: 'x' },
        dropoff: { name: 'b', phone: '+923211234567', address: 'y' },
      }),
    (error: unknown) =>
      error instanceof ModuleError &&
      error.code === 'delivery_provider_unavailable' &&
      error.statusCode === 503,
  );
  await provider.cancel('job-1'); // no transport: a no-op, not a throw
});

test('schedule books, calls core, then saves; DTO has no contacts', async () => {
  const repo = repository();
  const core = orders();
  const service = createDeliveryService({
    repo,
    providers: createProviderRegistry({ now }),
    orders: core.actions,
    now,
    newId: () => 'dlv_1',
  });

  const result = await service.schedule(deliveryInput());

  assert.equal(result.delivery.id, 'dlv_1');
  assert.equal(result.delivery.provider, 'manual');
  assert.equal(result.delivery.status, 'scheduled');
  assert.equal(result.quote.feePaisa, 56_500);
  assert.equal(repo.saved.length, 1);
  assert.deepEqual(core.calls, [
    {
      orderId: 'order-1',
      deliveryId: 'dlv_1',
      pickupAt: '2026-12-13T02:00:00.000Z',
      provider: 'manual',
      route: 'A',
    },
  ]);

  const json = JSON.stringify(result.delivery);
  assert.equal(json.includes('+923001234567'), false);
});

test('a core rejection cancels the courier booking and saves nothing', async () => {
  const cancels: string[] = [];
  const providers: DeliveryProviders = {
    manual: {
      id: 'manual',
      async book(input) {
        return {
          provider: 'manual',
          externalRef: `manual-${input.orderId}`,
          trackingUrl: null,
          bookedAt: NOW.toISOString(),
          status: 'booked',
        };
      },
      async cancel(ref) {
        cancels.push(ref);
      },
    },
    bykea: createBykeaProvider(null, now),
  };

  const repo = repository();
  const service = createDeliveryService({
    repo,
    providers,
    orders: orders({
      async schedulePickup() {
        throw Object.assign(new Error('order already picked up'), {
          statusCode: 409,
        });
      },
    }).actions,
    now,
  });

  await assert.rejects(
    () => service.schedule(deliveryInput()),
    (error: unknown) =>
      error instanceof ModuleError &&
      error.code === 'core_rejected' &&
      error.statusCode === 409 &&
      !error.message.includes('order already picked up'),
  );

  assert.deepEqual(cancels, ['manual-order-1']);
  assert.equal(repo.saved.length, 0);
});

test('a failed Bykea booking falls back to manual and says so', async () => {
  const brokenTransport: BykeaTransport = {
    async createJob() {
      throw new Error('bykea down');
    },
    async cancelJob() {},
  };

  const repo = repository();
  const core = orders();
  const service = createDeliveryService({
    repo,
    providers: createProviderRegistry({ bykeaTransport: brokenTransport, now }),
    orders: core.actions,
    bykeaEnabled: true,
    now,
  });

  const result = await service.schedule(deliveryInput());

  assert.equal(result.delivery.provider, 'manual');
  assert.equal(result.delivery.providerFallback, true);
  assert.equal(result.fallbackReason, 'bykea down');
  assert.equal(core.calls.length, 1);
  assert.deepEqual(
    (core.calls[0] as { provider: string }).provider,
    'manual',
  );
});

test('a failed manual booking is a soft 503', async () => {
  const service = createDeliveryService({
    repo: repository(),
    providers: {
      manual: {
        id: 'manual',
        async book() {
          throw new Error('partner rejected');
        },
        async cancel() {},
      },
      bykea: createBykeaProvider(null, now),
    },
    orders: orders().actions,
    now,
  });

  await assert.rejects(
    () => service.schedule(deliveryInput()),
    (error: unknown) =>
      error instanceof ModuleError &&
      error.code === 'delivery_provider_unavailable' &&
      error.statusCode === 503,
  );
});

test('booking validation rejects bad phones and timestamps', () => {
  assert.throws(
    () =>
      validateScheduleInput(
        deliveryInput({
          pickup: {
            name: 'Allah Ditta',
            phone: '03001234567',
            address: 'Basti Malook',
          },
        }),
      ),
    (error: unknown) =>
      error instanceof ModuleError &&
      error.code === 'invalid_filters' &&
      error.details.some((detail) => detail.includes('E.164')),
  );

  assert.throws(
    () => validateScheduleInput(deliveryInput({ pickupAt: 'tomorrow' })),
    ModuleError,
  );
  assert.throws(
    () => validateScheduleInput(deliveryInput({ qtyG: 1.5 })),
    ModuleError,
  );
});

test('cancel calls the partner and records the status', async () => {
  const cancels: string[] = [];
  const repo = repository({
    async findByOrderId() {
      return {
        id: 'dlv_1',
        orderId: 'order-1',
        route: 'A' as const,
        provider: 'manual' as const,
        feePaisa: 56_500,
        qtyG: 5_000,
        pickupAt: '2026-12-13T02:00:00.000Z',
        externalRef: 'manual-order-1',
        trackingUrl: null,
        status: 'scheduled' as const,
        providerFallback: false,
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      };
    },
  });

  const service = createDeliveryService({
    repo,
    providers: {
      manual: {
        id: 'manual',
        async book() {
          throw new Error('unused');
        },
        async cancel(ref) {
          cancels.push(ref);
        },
      },
      bykea: createBykeaProvider(null, now),
    },
    orders: orders().actions,
    now,
  });

  const cancelled = await service.cancel('order-1');
  assert.equal(cancelled.status, 'cancelled');
  assert.deepEqual(cancels, ['manual-order-1']);
  assert.deepEqual(repo.statuses, [{ id: 'dlv_1', status: 'cancelled' }]);
});

test('cancelling a delivery that does not exist is a typed 404', async () => {
  const service = createDeliveryService({
    repo: repository(),
    providers: createProviderRegistry({ now }),
    orders: orders().actions,
    now,
  });

  await assert.rejects(
    () => service.cancel('order-9'),
    (error: unknown) =>
      error instanceof ModuleError && error.code === 'delivery_not_found',
  );
});
