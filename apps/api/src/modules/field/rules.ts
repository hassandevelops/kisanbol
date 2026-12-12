/**
 * Pure rules for the field check-in.
 *
 * The field agent weighs the produce at the collection point. Gross weight
 * differences are normal (soil, crates, a bad day), so a small variance is
 * accepted silently, a large one needs a reason from the agent, and anything
 * absurd (a typo, a swapped order) is rejected outright.
 */
import { ModuleError } from '../lib/errors.ts';

/** Accepted without comment: 10% or 500 g, whichever is larger. */
export const FREE_VARIANCE_PCT = 10;
export const FREE_VARIANCE_MIN_G = 500;

/** Above this the number is almost certainly wrong; re-weigh or escalate. */
export const MAX_VARIANCE_PCT = 40;

export type WeighVerdict =
  | { kind: 'ok'; deltaG: number; variancePct: number }
  | {
      kind: 'needs_reason';
      deltaG: number;
      variancePct: number;
      message: string;
    }
  | { kind: 'rejected'; deltaG: number; variancePct: number; message: string };

export function weighVerdict(
  expectedQtyG: number,
  confirmedQtyG: number,
): WeighVerdict {
  if (!Number.isSafeInteger(expectedQtyG) || expectedQtyG <= 0) {
    throw new ModuleError(
      'field_check_invalid',
      400,
      'The expected weight on this assignment is not a valid number.',
    );
  }
  if (!Number.isSafeInteger(confirmedQtyG) || confirmedQtyG <= 0) {
    throw new ModuleError(
      'invalid_filters',
      400,
      'confirmedQtyG must be a positive whole number of grams.',
    );
  }

  const deltaG = confirmedQtyG - expectedQtyG;
  const variancePct = Math.round((Math.abs(deltaG) / expectedQtyG) * 1_000) / 10;
  const freeAllowance = Math.max(
    FREE_VARIANCE_MIN_G,
    Math.round((expectedQtyG * FREE_VARIANCE_PCT) / 100),
  );

  if (Math.abs(deltaG) <= freeAllowance) {
    return { kind: 'ok', deltaG, variancePct };
  }
  if (variancePct > MAX_VARIANCE_PCT) {
    return {
      kind: 'rejected',
      deltaG,
      variancePct,
      message: `The weight differs from the order by ${variancePct}%; weigh again or call ops before confirming.`,
    };
  }
  return {
    kind: 'needs_reason',
    deltaG,
    variancePct,
    message: `The weight differs from the order by ${variancePct}%; add a short reason to continue.`,
  };
}

export const PHOTO_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type PhotoContentType = (typeof PHOTO_CONTENT_TYPES)[number];

export function isPhotoContentType(value: string): value is PhotoContentType {
  return (PHOTO_CONTENT_TYPES as readonly string[]).includes(value);
}

const PHOTO_KEY = /^[A-Za-z0-9/_.-]{1,200}$/;

/** Photo keys come back from the app; reject anything that could escape a bucket prefix. */
export function isSafePhotoKey(key: string): boolean {
  return PHOTO_KEY.test(key) && !key.includes('..') && !key.startsWith('/');
}

export function validatePhotoKeys(keys: readonly string[]): void {
  const problems: string[] = [];
  if (keys.length === 0) problems.push('at least one photo is required');
  if (keys.length > 6) problems.push('at most 6 photos per check');
  for (const key of keys) {
    if (!isSafePhotoKey(key)) problems.push(`invalid photo key "${key}"`);
  }
  if (problems.length > 0) {
    throw new ModuleError(
      'field_check_invalid',
      400,
      'Invalid check photos.',
      problems,
    );
  }
}
