/**
 * Draft API contract for the crops endpoints.
 *
 * Source of truth until these schemas are moved into `packages/shared` by a PR
 * to Hassan (see `apps/api/src/modules/HANDOFF.md`). The shape here is what the
 * buyer app and ops panel should mock against.
 */
import { z } from 'zod';

export const cropGradeSchema = z.object({
  slug: z.string().min(1),
  nameEn: z.string().min(1),
  nameUr: z.string().min(1),
  descriptionEn: z.string().min(1),
  descriptionUr: z.string().min(1),
  sortOrder: z.number().int().nonnegative(),
});

export const cropSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  nameEn: z.string().min(1),
  nameUr: z.string().min(1),
  grades: z.array(cropGradeSchema).min(2).max(3),
});

export const cropListResponseSchema = z.object({
  crops: z.array(cropSchema),
});

export const cropParamsSchema = z.object({
  slug: z.string().min(1).max(64),
});

export type CropGradeDto = z.infer<typeof cropGradeSchema>;
export type CropDto = z.infer<typeof cropSchema>;
export type CropListResponse = z.infer<typeof cropListResponseSchema>;
