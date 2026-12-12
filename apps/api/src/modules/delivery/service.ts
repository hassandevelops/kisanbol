/**
 * Delivery orchestration: quote, book with a partner, then let core move the
 * order. The module never changes order status itself (CLAUDE.md rule 5); it
 * calls the injected core function and cancels the courier booking if core
 * rejects the transition.
 *
 * Pickup and drop-off contacts carry full phone numbers because a courier needs
 * them. They are stored with the delivery, never returned by list endpoints,
 * and never logged.
 */
import { ModuleError, fromCoreError } from '../lib/errors.ts';
import { isE164Phone } from '../lib/privacy.ts';
import type { CoreOrderActions } from '../lib/core-services.ts';
import {
  quoteDeliveryFee,
  type DeliveryProviderId,
  type DeliveryRates,
  type DeliveryRoute,
  type DeliveryTimeSlot,
  type FeeQuote,
  type QuoteOptions,
} from './fee.ts';
import type {
  DeliveryBooking,
  DeliveryContact,
  DeliveryProviders,
} from './provider.ts';

export type DeliveryStatus =
  | 'scheduled'
  | 'picked_up'
  | 'delivered'
  | 'cancelled'
  | 'failed';

export type DeliveryRecord = {
  id: string;
  orderId: string;
  route: DeliveryRoute;
  provider: DeliveryProviderId;
  feePaisa: number;
  qtyG: number;
  pickupAt: string;
  externalRef: string;
  trackingUrl: string | null;
  status: DeliveryStatus;
  /** True when Bykea failed and ops has to book manually. */
  providerFallback: boolean;
  createdAt: string;
  updatedAt: string;
};

/** What ops sees. Contacts stay out of the list view. */
export type DeliveryDto = DeliveryRecord;

export interface DeliveryRepository {
  save(record: DeliveryRecord): Promise<void>;
  findByOrderId(orderId: string): Promise<DeliveryRecord | null>;
  updateStatus(id: string, status: DeliveryStatus, at: string): Promise<void>;
}

export type ScheduleDeliveryInput = {
  orderId: string;
  qtyG: number;
  pickupAt: string;
  pickup: DeliveryContact;
  dropoff: DeliveryContact;
  route?: DeliveryRoute;
  distanceKm?: number;
  timeSlot?: DeliveryTimeSlot;
  notes?: string;
  /** Manual booking: reference and tracking link ops copied from the partner. */
  externalRef?: string;
  trackingUrl?: string;
};

export type ScheduleDeliveryResult = {
  delivery: DeliveryRecord;
  quote: FeeQuote;
  booking: DeliveryBooking;
  /** Set when the requested provider failed and manual booking took over. */
  fallbackReason?: string;
};

export type DeliveryService = {
  quote(input: Parameters<typeof quoteDeliveryFee>[0]): FeeQuote;
  schedule(input: ScheduleDeliveryInput): Promise<ScheduleDeliveryResult>;
  cancel(orderId: string): Promise<DeliveryRecord>;
  findByOrder(orderId: string): Promise<DeliveryRecord | null>;
};

export type DeliveryServiceOptions = {
  repo: DeliveryRepository;
  providers: DeliveryProviders;
  orders: CoreOrderActions;
  rates?: DeliveryRates;
  bykeaEnabled?: boolean;
  now?: () => Date;
  newId?: () => string;
};

const MAX_NOTES = 500;
const ISO_DATETIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

export function toDeliveryDto(record: DeliveryRecord): DeliveryDto {
  return {
    id: record.id,
    orderId: record.orderId,
    route: record.route,
    provider: record.provider,
    feePaisa: record.feePaisa,
    qtyG: record.qtyG,
    pickupAt: record.pickupAt,
    externalRef: record.externalRef,
    trackingUrl: record.trackingUrl,
    status: record.status,
    providerFallback: record.providerFallback,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function validateContact(
  contact: DeliveryContact | undefined,
  label: string,
  problems: string[],
): void {
  if (contact === undefined || typeof contact !== 'object') {
    problems.push(`${label} is required`);
    return;
  }
  if (typeof contact.name !== 'string' || contact.name.trim() === '') {
    problems.push(`${label}.name is required`);
  }
  if (typeof contact.phone !== 'string' || !isE164Phone(contact.phone)) {
    problems.push(`${label}.phone must be E.164, e.g. +923001234567`);
  }
  if (typeof contact.address !== 'string' || contact.address.trim() === '') {
    problems.push(`${label}.address is required`);
  }
}

export function validateScheduleInput(input: ScheduleDeliveryInput): void {
  const problems: string[] = [];

  if (typeof input.orderId !== 'string' || input.orderId.trim() === '') {
    problems.push('orderId is required');
  }
  if (!Number.isSafeInteger(input.qtyG) || input.qtyG <= 0) {
    problems.push('qtyG must be a positive whole number of grams');
  }
  if (typeof input.pickupAt !== 'string' || !ISO_DATETIME.test(input.pickupAt)) {
    problems.push('pickupAt must be an ISO 8601 timestamp');
  } else if (Number.isNaN(Date.parse(input.pickupAt))) {
    problems.push('pickupAt must be a valid date and time');
  }
  validateContact(input.pickup, 'pickup', problems);
  validateContact(input.dropoff, 'dropoff', problems);

  if (input.notes !== undefined && input.notes.length > MAX_NOTES) {
    problems.push(`notes must be at most ${MAX_NOTES} characters`);
  }
  if (input.trackingUrl !== undefined) {
    try {
      new URL(input.trackingUrl);
    } catch {
      problems.push('trackingUrl must be a URL');
    }
  }

  if (problems.length > 0) {
    throw new ModuleError(
      'invalid_filters',
      400,
      'Invalid delivery booking.',
      problems,
    );
  }
}

function normaliseInstant(value: string): string {
  return new Date(value).toISOString();
}

export function createDeliveryService(
  options: DeliveryServiceOptions,
): DeliveryService {
  const now = options.now ?? (() => new Date());
  const newId =
    options.newId ??
    (() => `dlv_${now().getTime().toString(36)}${Math.random().toString(36).slice(2, 8)}`);
  const quoteOptions: QuoteOptions = {
    rates: options.rates,
    now,
    bykeaEnabled: options.bykeaEnabled,
  };

  async function safeCancel(
    providerId: DeliveryProviderId,
    externalRef: string,
  ): Promise<boolean> {
    try {
      await options.providers[providerId].cancel(externalRef);
      return true;
    } catch {
      return false;
    }
  }

  return {
    quote(input) {
      return quoteDeliveryFee(input, quoteOptions);
    },

    async schedule(input) {
      validateScheduleInput(input);

      const quote = quoteDeliveryFee(
        {
          qtyG: input.qtyG,
          distanceKm: input.distanceKm,
          route: input.route,
          timeSlot: input.timeSlot,
        },
        quoteOptions,
      );

      const stamp = now();
      const record: DeliveryRecord = {
        id: newId(),
        orderId: input.orderId,
        route: quote.route,
        provider: quote.provider,
        feePaisa: quote.feePaisa,
        qtyG: input.qtyG,
        pickupAt: normaliseInstant(input.pickupAt),
        externalRef: '',
        trackingUrl: null,
        status: 'scheduled',
        providerFallback: false,
        createdAt: stamp.toISOString(),
        updatedAt: stamp.toISOString(),
      };

      let providerId = quote.provider;
      let fallbackReason: string | undefined;
      let booking: DeliveryBooking;

      try {
        booking = await options.providers[providerId].book({
          orderId: input.orderId,
          route: quote.route,
          qtyG: input.qtyG,
          feePaisa: quote.feePaisa,
          pickupAt: record.pickupAt,
          pickup: input.pickup,
          dropoff: input.dropoff,
          notes: input.notes,
          externalRef: input.externalRef,
          trackingUrl: input.trackingUrl,
        });
      } catch (error) {
        if (providerId !== 'bykea') {
          throw new ModuleError(
            'delivery_provider_unavailable',
            503,
            'The delivery partner could not confirm this booking; retry or book it manually.',
          );
        }

        // Bykea is optional: fall back to ops booking it by hand.
        fallbackReason =
          error instanceof Error ? error.message : 'Bykea booking failed';
        providerId = 'manual';
        record.providerFallback = true;
        record.provider = 'manual';
        booking = await options.providers.manual.book({
          orderId: input.orderId,
          route: quote.route,
          qtyG: input.qtyG,
          feePaisa: quote.feePaisa,
          pickupAt: record.pickupAt,
          pickup: input.pickup,
          dropoff: input.dropoff,
          notes: input.notes,
          externalRef: input.externalRef,
          trackingUrl: input.trackingUrl,
        });
      }

      record.externalRef = booking.externalRef;
      record.trackingUrl = booking.trackingUrl;

      try {
        await options.orders.schedulePickup({
          orderId: input.orderId,
          deliveryId: record.id,
          pickupAt: record.pickupAt,
          provider: providerId,
          route: quote.route,
        });
      } catch (error) {
        // Do not leave a courier booked against an order core refused to move.
        const cancelled = await safeCancel(providerId, booking.externalRef);
        const mapped = fromCoreError(
          error,
          'The order could not be updated, so the courier booking was released.',
        );
        if (!cancelled) {
          throw new ModuleError(
            mapped.code,
            mapped.statusCode,
            `${mapped.message} The courier booking ${booking.externalRef} could not be cancelled automatically; cancel it with the provider.`,
          );
        }
        throw mapped;
      }

      try {
        await options.repo.save(record);
      } catch {
        // The courier is booked and the order is scheduled; ops can re-enter
        // the reference. Surface it rather than pretending nothing happened.
        throw new ModuleError(
          'module_unavailable',
          503,
          `Courier booked (ref ${booking.externalRef}) but the delivery record could not be saved.`,
        );
      }

      return { delivery: record, quote, booking, fallbackReason };
    },

    async cancel(orderId) {
      const record = await options.repo.findByOrderId(orderId);
      if (record === null) {
        throw new ModuleError(
          'delivery_not_found',
          404,
          'No delivery is booked for this order.',
        );
      }
      if (record.status === 'cancelled') return record;

      if (!(await safeCancel(record.provider, record.externalRef))) {
        throw new ModuleError(
          'delivery_provider_unavailable',
          503,
          `The partner did not confirm the cancellation of ${record.externalRef}; try again or cancel it in their app.`,
        );
      }

      const at = now().toISOString();
      record.status = 'cancelled';
      record.updatedAt = at;
      await options.repo.updateStatus(record.id, 'cancelled', at);
      return record;
    },

    async findByOrder(orderId) {
      return options.repo.findByOrderId(orderId);
    },
  };
}
