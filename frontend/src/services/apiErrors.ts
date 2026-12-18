export type ApiErrorKind =
  | 'HTTP_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT_ERROR'
  | 'ABORTED'
  | 'PARSE_ERROR'
  | 'CONFIG_ERROR';

export interface ApiFieldError {
  readonly field: string;
  readonly message: string;
}

export interface BackendErrorPayload {
  readonly timestamp: string;
  readonly status: number;
  readonly errorCode: string;
  readonly message: string;
  readonly path: string;
  readonly fieldErrors: readonly ApiFieldError[];
}

export interface ApiErrorOptions {
  readonly kind: ApiErrorKind;
  readonly status?: number | null;
  readonly errorCode: string;
  readonly message: string;
  readonly path?: string | null;
  readonly timestamp?: string | null;
  readonly fieldErrors?: readonly ApiFieldError[];
  readonly cause?: unknown;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly errorCode: string;
  readonly path: string | null;
  readonly timestamp: string | null;
  readonly fieldErrors: readonly ApiFieldError[];

  constructor(options: ApiErrorOptions) {
    super(options.message);
    this.name = 'ApiError';
    this.kind = options.kind;
    this.status = options.status ?? null;
    this.errorCode = options.errorCode;
    this.path = options.path ?? null;
    this.timestamp = options.timestamp ?? null;
    this.fieldErrors = options.fieldErrors ? [...options.fieldErrors] : [];
    if (options.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isRetryable(): boolean {
    return (
      this.kind === 'NETWORK_ERROR' ||
      this.kind === 'TIMEOUT_ERROR' ||
      (this.status !== null && this.status >= 500)
    );
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function parseBackendErrorResponse(
  status: number,
  rawBody: string,
  requestPath: string
): ApiError {
  if (rawBody.trim().length > 0) {
    try {
      const parsed: unknown = JSON.parse(rawBody);
      if (isBackendErrorPayload(parsed)) {
        return new ApiError({
          kind: 'HTTP_ERROR',
          status: typeof parsed.status === 'number' ? parsed.status : status,
          errorCode: parsed.errorCode,
          message: parsed.message,
          path: parsed.path || requestPath,
          timestamp: typeof parsed.timestamp === 'string' ? parsed.timestamp : null,
          fieldErrors: parsed.fieldErrors,
        });
      }
    } catch {
      // Non-JSON error body falls through to safe fallback below
    }
  }

  return new ApiError({
    kind: 'HTTP_ERROR',
    status,
    errorCode: defaultErrorCodeForStatus(status),
    message: defaultMessageForStatus(status),
    path: requestPath,
  });
}

function isBackendErrorPayload(value: unknown): value is BackendErrorPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  if (typeof obj.errorCode !== 'string' || typeof obj.message !== 'string') {
    return false;
  }
  if (obj.fieldErrors !== undefined && !Array.isArray(obj.fieldErrors)) {
    return false;
  }
  return true;
}

function defaultErrorCodeForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'VALIDATION_ERROR';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'RESOURCE_NOT_FOUND';
    case 405:
      return 'METHOD_NOT_ALLOWED';
    case 409:
      return 'CONFLICT';
    case 412:
      return 'PRECONDITION_FAILED';
    case 415:
      return 'UNSUPPORTED_MEDIA_TYPE';
    default:
      return status >= 500 ? 'INTERNAL_SERVER_ERROR' : `HTTP_${status}`;
  }
}

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'Request could not be processed due to invalid input.';
    case 401:
      return 'Authentication is required to access this resource.';
    case 403:
      return 'Access to this resource is forbidden.';
    case 404:
      return 'The requested resource was not found.';
    case 405:
      return 'This HTTP method is not supported for the requested endpoint.';
    case 409:
      return 'Request conflicted with the current state of the resource.';
    case 412:
      return 'A required workspace precondition was not met.';
    case 415:
      return 'Unsupported content media type.';
    default:
      return status >= 500
        ? 'An unexpected server error occurred. Please try again.'
        : `Request failed with HTTP status ${status}.`;
  }
}
