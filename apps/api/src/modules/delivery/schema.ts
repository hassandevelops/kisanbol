/** Draft contract for delivery routes. Move into packages/shared by PR. */
import { z } from 'zod';

const e164 = z.string().regex(/^\+[1-9]\d{8,14}$/);
const isoDateTime = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/,
  );

export const deliveryRouteEnum = z.enum(['A', 'B', 'C']);
export const deliveryTimeSlotEnum = z.enum(['standard', 'early_morning']);

export const deliveryContactSchema = z.object({
  name: z.string().min(1).max(120),
  phone: e164,
  address: z.string().min(1).max(500),
});

export const deliveryQuoteRequestSchema = z.object({
  qtyG: z.number().int().positive(),
  distanceKm: z.number().min(0).max(500).optional(),
  route: deliveryRouteEnum.optional(),
  timeSlot: deliveryTimeSlotEnum.optional(),
});

export const deliveryQuoteSchema = z.object({
  route: deliveryRouteEnum,
  provider: z.enum(['manual', 'bykea']),
  feePaisa: z.number().int().positive(),
  basePaisa: z.number().int().nonnegative(),
  distancePaisa: z.number().int().nonnegative(),
  weightPaisa: z.number().int().nonnegative(),
  surchargePaisa: z.number().int().nonnegative(),
  distanceKmUsed: z.number().nonnegative(),
  distanceEstimated: z.boolean(),
  timeSlot: deliveryTimeSlotEnum,
  minimumApplied: z.boolean(),
  quotedAt: isoDateTime,
});

export const deliveryScheduleRequestSchema = z.object({
  orderId: z.string().min(1).max(64),
  qtyG: z.number().int().positive(),
  pickupAt: isoDateTime,
  pickup: deliveryContactSchema,
  dropoff: deliveryContactSchema,
  route: deliveryRouteEnum.optional(),
  distanceKm: z.number().min(0).max(500).optional(),
  timeSlot: deliveryTimeSlotEnum.optional(),
  notes: z.string().max(500).optional(),
  externalRef: z.string().max(120).optional(),
  trackingUrl: z.string().url().optional(),
});

export const deliverySchema = z.object({
  id: z.string().min(1),
  orderId: z.string().min(1),
  route: deliveryRouteEnum,
  provider: z.enum(['manual', 'bykea']),
  feePaisa: z.number().int().positive(),
  qtyG: z.number().int().positive(),
  pickupAt: isoDateTime,
  externalRef: z.string().min(1),
  trackingUrl: z.string().url().nullable(),
  status: z.enum([
    'scheduled',
    'picked_up',
    'delivered',
    'cancelled',
    'failed',
  ]),
  providerFallback: z.boolean(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});

export type DeliveryQuoteRequest = z.infer<typeof deliveryQuoteRequestSchema>;
export type DeliveryScheduleRequest = z.infer<
  typeof deliveryScheduleRequestSchema
>;
export type DeliveryDto = z.infer<typeof deliverySchema>;
