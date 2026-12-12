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
  | 'module_unavailable';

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
