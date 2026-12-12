/** Draft contract for the collection-points endpoints. Move to packages/shared. */
import { z } from 'zod';

export const collectionPointSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  district: z.string().min(1),
  tehsil: z.string().min(1),
  address: z.string().min(1),
  locationHint: z.string(),
  openingHours: z.string(),
});

export const collectionPointListSchema = z.object({
  items: z.array(collectionPointSchema),
});

export const collectionPointQuerySchema = z.object({
  district: z.string().min(1).max(80).optional(),
  tehsil: z.string().min(1).max(80).optional(),
});

export type CollectionPointDto = z.infer<typeof collectionPointSchema>;
