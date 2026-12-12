/** Draft contract for field and collection-point routes. Move to packages/shared. */
import { z } from 'zod';

const isoDateTime = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/,
  );

export const fieldAssignmentSchema = z.object({
  orderId: z.string().min(1),
  farmerId: z.string().min(1),
  pointId: z.string().min(1),
  expectedQtyG: z.number().int().positive(),
  cropSlug: z.string().min(1),
  farmerName: z.string().min(1),
  farmerPhoneMasked: z.string().min(1),
});

export const fieldAssignmentListSchema = z.object({
  items: z.array(fieldAssignmentSchema),
});

export const fieldAssignmentQuerySchema = z.object({
  pointId: z.string().min(1).max(64).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const fieldCheckInSchema = z.object({
  orderId: z.string().min(1).max(64),
  confirmedQtyG: z.number().int().positive(),
  photoKeys: z.array(z.string().min(1).max(200)).min(1).max(6),
  varianceReason: z.string().max(200).optional(),
  notes: z.string().max(500).optional(),
});

export const fieldCheckSchema = z.object({
  id: z.string().min(1),
  orderId: z.string().min(1),
  pointId: z.string().min(1),
  agentId: z.string().min(1),
  expectedQtyG: z.number().int().positive(),
  confirmedQtyG: z.number().int().positive(),
  variancePct: z.number(),
  varianceReason: z.string().nullable(),
  photoKeys: z.array(z.string().min(1)),
  notes: z.string().nullable(),
  status: z.enum(['confirmed', 'cancelled']),
  checkedInAt: isoDateTime,
});

export const farmerVerifySchema = z.object({
  method: z.enum(['cnic_check', 'field_visit']),
  notes: z.string().max(500).optional(),
});

export const photoUploadRequestSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});

export const photoUploadSchema = z.object({
  key: z.string().min(1),
  url: z.string().url(),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});

export type FieldAssignmentDto = z.infer<typeof fieldAssignmentSchema>;
export type FieldCheckDto = z.infer<typeof fieldCheckSchema>;
