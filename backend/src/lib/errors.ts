import type { ErrorCode } from '@blanket-run/shared';

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(code: ErrorCode, statusCode: number, message: string, details?: unknown) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super('VALIDATION_ERROR', 400, message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super('UNAUTHORIZED', 401, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super('FORBIDDEN', 403, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super('NOT_FOUND', 404, message);
  }
}

export class BundleUnavailableError extends AppError {
  constructor(message = 'Another volunteer just claimed this bundle') {
    super('BUNDLE_UNAVAILABLE', 409, message);
  }
}

export class ShelterNeedExceededError extends AppError {
  constructor(message = 'This shelter no longer needs that many') {
    super('SHELTER_NEED_EXCEEDED', 409, message);
  }
}

export class InvalidStateError extends AppError {
  constructor(message: string) {
    super('INVALID_STATE', 409, message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super('CONFLICT', 409, message);
  }
}

export class IdempotencyMismatchError extends AppError {
  constructor(message = 'Request ID was already used with different parameters') {
    super('IDEMPOTENCY_MISMATCH', 409, message);
  }
}
