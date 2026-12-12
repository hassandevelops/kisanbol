/**
 * Draft API contract for the crops endpoints.
 *
 * Moves into `packages/shared` by PR (see `modules/HANDOFF.md`). The shape
 * mirrors the core `Crop` model so the app and the database agree.
 */
import { z } from 'zod';

export const cropGradeSchema = z.object({
  code: z.string().min(1).max(4),
  descriptions: z.object({
    en: z.string().min(1),
    ur: z.string().min(1),
    pa: z.string().min(1).optional(),
  }),
});

export const cropSchema = z.object({
  id: z.string().min(1).max(64),
  nameEn: z.string().min(1),
  nameUr: z.string().min(1),
  grades: z.array(cropGradeSchema).min(2).max(3),
});

export const cropListResponseSchema = z.object({
  crops: z.array(cropSchema),
});

export const cropParamsSchema = z.object({
  id: z.string().min(1).max(64),
});

export type CropGradeDto = z.infer<typeof cropGradeSchema>;
export type CropDto = z.infer<typeof cropSchema>;
export type CropListResponse = z.infer<typeof cropListResponseSchema>;
