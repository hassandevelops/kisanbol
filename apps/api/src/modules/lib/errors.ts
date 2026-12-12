/**
 * Errors a module is allowed to return to its caller.
 *
 * Callers (voice agent, buyer app, ops panel) are built to carry on when a
 * module fails, so every failure must have a stable machine-readable code and
 * must never leak internals or personal data.
 */

export type ModuleErrorCode =
  | 'invalid_filters'
  | 'invalid_mandi_price'
  | 'invalid_import_file'
  | 'crop_not_found'
  | 'farmer_not_found'
  | 'listing_not_found'
  | 'mandi_price_unavailable'
  | 'catalogue_unavailable'
  | 'module_unavailable'
  | 'delivery_not_found'
  | 'delivery_provider_unavailable'
  | 'delivery_schedule_failed'
  | 'collection_point_not_found'
  | 'field_assignment_not_found'
  | 'field_check_invalid'
  | 'core_rejected'
  | 'unauthenticated'
  | 'forbidden'
  | 'storage_unavailable';

export class ModuleError extends Error {
  readonly code: ModuleErrorCode;
  readonly statusCode: number;
  readonly details: readonly string[];

  constructor(
    code: ModuleErrorCode,
    statusCode: number,
    message: string,
    details: readonly string[] = [],
  ) {
    super(message);
    this.name = 'ModuleError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function isModuleError(error: unknown): error is ModuleError {
  return error instanceof ModuleError;
}

export type ErrorBody = {
  error: {
    code: ModuleErrorCode;
    message: string;
    details?: string[];
  };
};

export function toErrorBody(error: ModuleError): ErrorBody {
  const body: ErrorBody = {
    error: { code: error.code, message: error.message },
  };
  if (error.details.length > 0) {
    body.error.details = [...error.details];
  }
  return body;
}

/**
 * Maps an error thrown by a core service function to a module error.
 *
 * Core 4xx messages are deliberately replaced with neutral text: a core error
 * may include database or PII detail that must not reach a module response.
 * Ops can read the real error in the server log.
 */
export function fromCoreError(error: unknown, fallbackMessage: string): ModuleError {
  if (isModuleError(error)) return error;

  const status = httpStatusOf(error);
  if (status === 401) {
    return new ModuleError('unauthenticated', 401, 'Authentication required.');
  }
  if (status === 403) {
    return new ModuleError('forbidden', 403, 'You do not have access to this action.');
  }
  if (status === 404) {
    return new ModuleError('core_rejected', 404, 'The record was not found.');
  }
  if (status === 409) {
    return new ModuleError(
      'core_rejected',
      409,
      'The order is not in a state that allows this action.',
    );
  }
  if (status === 422 || status === 400) {
    return new ModuleError('core_rejected', status, 'The request was rejected.');
  }

  return new ModuleError('core_rejected', 502, fallbackMessage);
}

function httpStatusOf(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) return null;
  const candidate = error as { statusCode?: unknown; status?: unknown };
  const status =
    typeof candidate.statusCode === 'number'
      ? candidate.statusCode
      : typeof candidate.status === 'number'
        ? candidate.status
        : null;
  return status !== null && status >= 400 && status <= 599 ? status : null;
}
