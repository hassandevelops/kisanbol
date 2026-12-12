/**
 * Delivery fee quote and route choice (Route A / B / C from the PRD).
 *
 * PLACEHOLDER RATES: the pilot has no delivery data yet, so these numbers are
 * a documented starting point for ops to tune, not a market rate. They live in
 * one config object and can be overridden by the server. The buyer always sees
 * the fee before paying, and the farmer pays nothing for transport.
 */
import { ModuleError } from '../lib/errors.ts';
import { roundToStep } from '../lib/units.ts';

export type DeliveryRoute = 'A' | 'B' | 'C';
export type DeliveryProviderId = 'manual' | 'bykea';
export type DeliveryTimeSlot = 'standard' | 'early_morning';

export type DeliveryRates = {
  basePaisa: Record<DeliveryRoute, number>;
  perKmPaisa: Record<DeliveryRoute, number>;
  perKgPaisa: Record<DeliveryRoute, number>;
  /** Used when the caller has no distance; flagged in the quote. */
  assumedDistanceKm: Record<DeliveryRoute, number>;
  earlyMorningSurchargePaisa: number;
  minimumFeePaisa: number;
  stepPaisa: number;
};

export const PILOT_DELIVERY_RATES: DeliveryRates = {
  basePaisa: { A: 15_000, B: 25_000, C: 80_000 }, // Rs 150 / 250 / 800
  perKmPaisa: { A: 4_000, B: 1_500, C: 6_000 }, // Rs 40 / 15 / 60 per km
  perKgPaisa: { A: 300, B: 200, C: 50 }, // Rs 3 / 2 / 0.5 per kg
  assumedDistanceKm: { A: 30, B: 50, C: 80 },
  earlyMorningSurchargePaisa: 10_000, // Rs 100
  minimumFeePaisa: 15_000, // Rs 150
  stepPaisa: 500, // round to Rs 5
};

const MAX_QTY_G = 10_000_000; // 10 tonnes, catches typos
const MAX_DISTANCE_KM = 500;

export type RouteInput = {
  qtyG: number;
  distanceKm?: number;
};

/** Route C for bulk, A for peri-urban direct, B (collection point) otherwise. */
export function chooseRoute(input: RouteInput): DeliveryRoute {
  assertQty(input.qtyG);
  assertDistance(input.distanceKm);
  if (input.qtyG >= 200_000) return 'C';
  if (input.distanceKm !== undefined && input.distanceKm <= 30) return 'A';
  return 'B';
}

export type FeeQuoteInput = RouteInput & {
  route?: DeliveryRoute;
  timeSlot?: DeliveryTimeSlot;
};

export type FeeQuote = {
  route: DeliveryRoute;
  provider: DeliveryProviderId;
  feePaisa: number;
  basePaisa: number;
  distancePaisa: number;
  weightPaisa: number;
  surchargePaisa: number;
  distanceKmUsed: number;
  distanceEstimated: boolean;
  timeSlot: DeliveryTimeSlot;
  minimumApplied: boolean;
  quotedAt: string;
};

export type QuoteOptions = {
  rates?: DeliveryRates;
  now?: () => Date;
  /** Bykea is off until credentials exist; manual booking is the fallback. */
  bykeaEnabled?: boolean;
};

export function quoteDeliveryFee(
  input: FeeQuoteInput,
  options: QuoteOptions = {},
): FeeQuote {
  assertQty(input.qtyG);
  assertDistance(input.distanceKm);
  if (input.route !== undefined && !isRoute(input.route)) {
    throw new ModuleError('invalid_filters', 400, 'route must be A, B or C.');
  }

  const rates = options.rates ?? PILOT_DELIVERY_RATES;
  const now = options.now ?? (() => new Date());
  const route = input.route ?? chooseRoute(input);
  const timeSlot = input.timeSlot ?? 'standard';

  if (timeSlot !== 'standard' && timeSlot !== 'early_morning') {
    throw new ModuleError(
      'invalid_filters',
      400,
      'timeSlot must be standard or early_morning.',
    );
  }

  const distanceKmUsed =
    input.distanceKm ?? rates.assumedDistanceKm[route];
  const weightKg = Math.ceil(input.qtyG / 1_000);

  const basePaisa = rates.basePaisa[route];
  const distancePaisa = Math.round(distanceKmUsed * rates.perKmPaisa[route]);
  const weightPaisa = weightKg * rates.perKgPaisa[route];
  const surchargePaisa =
    timeSlot === 'early_morning' ? rates.earlyMorningSurchargePaisa : 0;

  const raw = basePaisa + distancePaisa + weightPaisa + surchargePaisa;
  const rounded = roundToStep(raw, rates.stepPaisa);
  const minimumApplied = rounded < rates.minimumFeePaisa;
  const feePaisa = Math.max(rounded, rates.minimumFeePaisa);

  const provider: DeliveryProviderId =
    options.bykeaEnabled === true &&
    route === 'A' &&
    input.qtyG <= 10_000 // Bykea parcels are up to 10 kg
      ? 'bykea'
      : 'manual';

  return {
    route,
    provider,
    feePaisa,
    basePaisa,
    distancePaisa,
    weightPaisa,
    surchargePaisa,
    distanceKmUsed,
    distanceEstimated: input.distanceKm === undefined,
    timeSlot,
    minimumApplied,
    quotedAt: now().toISOString(),
  };
}

function isRoute(value: string): value is DeliveryRoute {
  return value === 'A' || value === 'B' || value === 'C';
}

function assertQty(qtyG: number): void {
  if (!Number.isSafeInteger(qtyG) || qtyG <= 0 || qtyG > MAX_QTY_G) {
    throw new ModuleError(
      'invalid_filters',
      400,
      'qtyG must be a positive whole number of grams (max 10 tonnes).',
    );
  }
}

function assertDistance(distanceKm: number | undefined): void {
  if (distanceKm === undefined) return;
  if (
    !Number.isFinite(distanceKm) ||
    distanceKm < 0 ||
    distanceKm > MAX_DISTANCE_KM
  ) {
    throw new ModuleError(
      'invalid_filters',
      400,
      'distanceKm must be between 0 and 500.',
    );
  }
}
