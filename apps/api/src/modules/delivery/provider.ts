/**
 * Delivery partners behind one interface.
 *
 * Manual is the MVP path: ops books in the partner's business app and enters
 * the reference/tracking here. Bykea is M3 and lands behind the same interface,
 * so a broken Bykea config falls back to manual without touching orders.
 */
import { ModuleError } from '../lib/errors.ts';
import type { DeliveryProviderId, DeliveryRoute } from './fee.ts';

export type DeliveryContact = {
  name: string;
  phone: string;
  address: string;
};

export type DeliveryBookingInput = {
  orderId: string;
  route: DeliveryRoute;
  qtyG: number;
  feePaisa: number;
  pickupAt: string;
  pickup: DeliveryContact;
  dropoff: DeliveryContact;
  notes?: string;
  /** Manual bookings only: what ops entered from the partner app. */
  externalRef?: string;
  trackingUrl?: string;
};

export type DeliveryBooking = {
  provider: DeliveryProviderId;
  externalRef: string;
  trackingUrl: string | null;
  bookedAt: string;
  status: 'booked' | 'pending';
};

export interface DeliveryProvider {
  readonly id: DeliveryProviderId;
  book(input: DeliveryBookingInput): Promise<DeliveryBooking>;
  cancel(externalRef: string): Promise<void>;
}

export function createManualProvider(
  now: () => Date = () => new Date(),
): DeliveryProvider {
  return {
    id: 'manual',
    async book(input) {
      return {
        provider: 'manual',
        externalRef: input.externalRef ?? `manual-${input.orderId}`,
        trackingUrl: input.trackingUrl ?? null,
        bookedAt: now().toISOString(),
        status: 'booked',
      };
    },
    async cancel() {
      // Nothing to call: ops cancels in the partner's app.
    },
  };
}

/**
 * Bykea Open API v2 seam (M3). The transport is injected so credentials and
 * request signing stay in the server, and tests can fake the network.
 */
export type BykeaJobRequest = {
  orderId: string;
  pickup: DeliveryContact;
  dropoff: DeliveryContact;
  qtyG: number;
  pickupAt: string;
  note?: string;
};

export type BykeaJobResponse = {
  jobId: string;
  trackingUrl?: string;
};

export type BykeaTransport = {
  createJob(request: BykeaJobRequest): Promise<BykeaJobResponse>;
  cancelJob(jobId: string): Promise<void>;
};

export function createBykeaProvider(
  transport: BykeaTransport | null,
  now: () => Date = () => new Date(),
): DeliveryProvider {
  return {
    id: 'bykea',
    async book(input) {
      if (transport === null) {
        throw new ModuleError(
          'delivery_provider_unavailable',
          503,
          'Bykea is not configured; book this delivery manually.',
        );
      }

      const response = await transport.createJob({
        orderId: input.orderId,
        pickup: input.pickup,
        dropoff: input.dropoff,
        qtyG: input.qtyG,
        pickupAt: input.pickupAt,
        note: input.notes,
      });

      return {
        provider: 'bykea',
        externalRef: response.jobId,
        trackingUrl: response.trackingUrl ?? null,
        bookedAt: now().toISOString(),
        status: 'booked',
      };
    },
    async cancel(externalRef) {
      if (transport === null) return;
      await transport.cancelJob(externalRef);
    },
  };
}

export type DeliveryProviders = Record<DeliveryProviderId, DeliveryProvider>;

export function createProviderRegistry(options: {
  bykeaTransport?: BykeaTransport | null;
  now?: () => Date;
} = {}): DeliveryProviders {
  const now = options.now ?? (() => new Date());
  return {
    manual: createManualProvider(now),
    bykea: createBykeaProvider(options.bykeaTransport ?? null, now),
  };
}
