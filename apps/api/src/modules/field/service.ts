/**
 * Field and collection-point actions.
 *
 * Two jobs, both of which end in a core call:
 *   1. check in produce at a collection point (weigh, photograph), which lets
 *      core move the order to `picked_up`;
 *   2. verify a farmer after a visit.
 *
 * Money and order state stay in core. A failed core call leaves no check
 * record behind, so ops can retry without double-counting.
 */
import { ModuleError, fromCoreError } from '../lib/errors.ts';
import type {
  CoreFarmerActions,
  CoreOrderActions,
  PhotoSigner,
} from '../lib/core-services.ts';
import {
  isPhotoContentType,
  validatePhotoKeys,
  weighVerdict,
  type PhotoContentType,
} from './rules.ts';

export type FieldCheckStatus = 'confirmed' | 'cancelled';

export type FieldCheckRecord = {
  id: string;
  orderId: string;
  pointId: string;
  agentId: string;
  expectedQtyG: number;
  confirmedQtyG: number;
  variancePct: number;
  varianceReason: string | null;
  photoKeys: string[];
  notes: string | null;
  status: FieldCheckStatus;
  checkedInAt: string;
};

export type FieldAssignment = {
  orderId: string;
  farmerId: string;
  pointId: string;
  expectedQtyG: number;
  cropSlug: string;
  farmerName: string;
  /** Masked phone for the agent's own list; never the full number. */
  farmerPhoneMasked: string;
};

export interface FieldRepository {
  findAssignment(orderId: string): Promise<FieldAssignment | null>;
  listAssignments(filter: {
    pointId?: string;
    date: string;
  }): Promise<FieldAssignment[]>;
  saveCheck(check: FieldCheckRecord): Promise<void>;
  findCheck(checkId: string): Promise<FieldCheckRecord | null>;
}

export type CheckInInput = {
  orderId: string;
  agentId: string;
  confirmedQtyG: number;
  photoKeys: string[];
  /** Required when the weight is outside the free allowance. */
  varianceReason?: string;
  notes?: string;
};

export type VerifyFarmerInput = {
  farmerId: string;
  method: 'cnic_check' | 'field_visit';
  notes?: string;
};

export type PhotoUpload = {
  key: string;
  url: string;
  contentType: PhotoContentType;
};

export type FieldService = {
  assignments(input: { pointId?: string; date?: string }): Promise<FieldAssignment[]>;
  checkIn(input: CheckInInput, actorId: string): Promise<FieldCheckRecord>;
  verifyFarmer(input: VerifyFarmerInput, actorId: string): Promise<void>;
  photoUploadUrl(input: {
    checkId: string;
    contentType: string;
  }): Promise<PhotoUpload>;
};

export type FieldServiceOptions = {
  repo: FieldRepository;
  orders: CoreOrderActions;
  farmers: CoreFarmerActions;
  /** Optional: photo URLs are only needed once object storage exists. */
  photos?: PhotoSigner;
  now?: () => Date;
  newId?: () => string;
  today?: () => string;
};

const MAX_NOTES = 500;
const MAX_REASON = 200;

export function createFieldService(options: FieldServiceOptions): FieldService {
  const now = options.now ?? (() => new Date());
  const today =
    options.today ??
    (() =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Karachi',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(now()));
  const newId =
    options.newId ??
    (() =>
      `chk_${now().getTime().toString(36)}${Math.random().toString(36).slice(2, 8)}`);

  return {
    async assignments(input) {
      const date = input.date ?? today();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new ModuleError(
          'invalid_filters',
          400,
          'date must be YYYY-MM-DD.',
        );
      }
      return options.repo.listAssignments({ pointId: input.pointId, date });
    },

    async checkIn(input, actorId) {
      const problems: string[] = [];
      if (typeof input.orderId !== 'string' || input.orderId.trim() === '') {
        problems.push('orderId is required');
      }
      if (typeof actorId !== 'string' || actorId.trim() === '') {
        problems.push('the agent could not be identified');
      }
      if (input.notes !== undefined && input.notes.length > MAX_NOTES) {
        problems.push(`notes must be at most ${MAX_NOTES} characters`);
      }
      if (input.varianceReason !== undefined && input.varianceReason.length > MAX_REASON) {
        problems.push(`varianceReason must be at most ${MAX_REASON} characters`);
      }
      validatePhotoKeysOrProblems(input.photoKeys, problems);

      if (problems.length > 0) {
        throw new ModuleError(
          'field_check_invalid',
          400,
          'Invalid field check.',
          problems,
        );
      }

      const assignment = await options.repo.findAssignment(input.orderId);
      if (assignment === null) {
        throw new ModuleError(
          'field_assignment_not_found',
          404,
          'No produce pickup is assigned for this order.',
        );
      }

      const verdict = weighVerdict(assignment.expectedQtyG, input.confirmedQtyG);
      if (verdict.kind === 'rejected') {
        throw new ModuleError('field_check_invalid', 422, verdict.message);
      }
      if (verdict.kind === 'needs_reason') {
        const reason = input.varianceReason?.trim() ?? '';
        if (reason === '') {
          throw new ModuleError(
            'field_check_invalid',
            422,
            verdict.message,
            [verdict.message],
          );
        }
      }

      const checkId = newId();
      try {
        await options.orders.markPickedUp({
          orderId: input.orderId,
          checkId,
          confirmedQtyG: input.confirmedQtyG,
        });
      } catch (error) {
        throw fromCoreError(
          error,
          'The pickup could not be confirmed; nothing was saved.',
        );
      }

      const check: FieldCheckRecord = {
        id: checkId,
        orderId: input.orderId,
        pointId: assignment.pointId,
        agentId: actorId,
        expectedQtyG: assignment.expectedQtyG,
        confirmedQtyG: input.confirmedQtyG,
        variancePct: verdict.variancePct,
        varianceReason: input.varianceReason?.trim() || null,
        photoKeys: [...input.photoKeys],
        notes: input.notes?.trim() || null,
        status: 'confirmed',
        checkedInAt: now().toISOString(),
      };

      await options.repo.saveCheck(check);
      return check;
    },

    async verifyFarmer(input, actorId) {
      const problems: string[] = [];
      if (typeof input.farmerId !== 'string' || input.farmerId.trim() === '') {
        problems.push('farmerId is required');
      }
      if (input.method !== 'cnic_check' && input.method !== 'field_visit') {
        problems.push('method must be cnic_check or field_visit');
      }
      if (input.notes !== undefined && input.notes.length > MAX_NOTES) {
        problems.push(`notes must be at most ${MAX_NOTES} characters`);
      }
      if (problems.length > 0) {
        throw new ModuleError(
          'field_check_invalid',
          400,
          'Invalid verification.',
          problems,
        );
      }

      try {
        await options.farmers.verify({
          farmerId: input.farmerId,
          verifiedBy: actorId,
          method: input.method,
          ...(input.notes === undefined ? {} : { notes: input.notes }),
        });
      } catch (error) {
        throw fromCoreError(error, 'The farmer could not be verified.');
      }
    },

    async photoUploadUrl(input) {
      if (options.photos === undefined) {
        throw new ModuleError(
          'storage_unavailable',
          503,
          'Photo uploads are not configured yet; record the check without a photo and tell ops.',
        );
      }
      if (!isPhotoContentType(input.contentType)) {
        throw new ModuleError(
          'field_check_invalid',
          400,
          'Photos must be JPEG, PNG or WebP.',
        );
      }

      const check = await options.repo.findCheck(input.checkId);
      if (check === null) {
        throw new ModuleError(
          'field_assignment_not_found',
          404,
          'That check does not exist.',
        );
      }

      const extension =
        input.contentType === 'image/png'
          ? 'png'
          : input.contentType === 'image/webp'
            ? 'webp'
            : 'jpg';
      const key = `checks/${check.id}/${now().getTime().toString(36)}${Math.random()
        .toString(36)
        .slice(2, 8)}.${extension}`;

      let url: string;
      try {
        url = await options.photos.sign(key);
      } catch {
        throw new ModuleError(
          'storage_unavailable',
          503,
          'Photo storage is unavailable; try again.',
        );
      }

      return { key, url, contentType: input.contentType };
    },
  };
}

function validatePhotoKeysOrProblems(
  keys: readonly string[],
  problems: string[],
): void {
  if (!Array.isArray(keys)) {
    problems.push('photoKeys must be a list');
    return;
  }
  try {
    validatePhotoKeys(keys);
  } catch (error) {
    if (error instanceof ModuleError) problems.push(...error.details);
    else problems.push('invalid photo keys');
  }
}
