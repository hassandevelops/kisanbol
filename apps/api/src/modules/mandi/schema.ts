/**
 * Draft API contract for `/internal/agent/mandi-price` (TECH_SPEC §6).
 * Move into `packages/shared` by PR before the voice agent consumes it.
 */
import { z } from 'zod';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

export const mandiPriceQuerySchema = z.object({
  /** Crop id or slug; the voice agent only knows ids. */
  cropId: z.string().min(1).max(64),
  district: z.string().min(1).max(80),
  date: isoDate.optional(),
});

export const mandiPriceResponseSchema = z.object({
  cropSlug: z.string().min(1),
  mandi: z.string().min(1),
  district: z.string().min(1),
  date: isoDate,
  minPaisaPerKg: z.number().int().positive(),
  maxPaisaPerKg: z.number().int().positive(),
  modalPaisaPerKg: z.number().int().positive(),
  suggestedPaisaPerKg: z.number().int().positive(),
  upliftPct: z.number().int().min(0).max(100),
  source: z.string().min(1),
});

export type MandiPriceQuery = z.infer<typeof mandiPriceQuerySchema>;
export type MandiPriceResponse = z.infer<typeof mandiPriceResponseSchema>;
