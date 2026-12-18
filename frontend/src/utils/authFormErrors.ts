import { isApiError } from '../services/apiErrors';
import type { BaseSelectableCurrency } from '../services/apiTypes';
import { parseValidDecimal } from './decimal';

export const BASE_CURRENCY_OPTIONS: ReadonlyArray<{
  readonly code: BaseSelectableCurrency;
  readonly label: string;
}> = [
  { code: 'INR', label: 'INR — Indian Rupee' },
  { code: 'USD', label: 'USD — US Dollar' },
  { code: 'EUR', label: 'EUR — Euro' },
  { code: 'GBP', label: 'GBP — British Pound Sterling' },
  { code: 'SGD', label: 'SGD — Singapore Dollar' },
  { code: 'AED', label: 'AED — UAE Dirham' },
];

export const BASE_CURRENCY_SET = new Set<string>(
  BASE_CURRENCY_OPTIONS.map((opt) => opt.code)
);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmailFormat(rawEmail: string): boolean {
  return EMAIL_PATTERN.test(rawEmail.trim());
}

export function getTodayUtcIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Validates signed opening balance amount using BigInt-scaled `parseValidDecimal`
 * (zero IEEE-754 floating-point usage) and DECIMAL(19,4) integer digit bounds.
 */
export function validateSignedOpeningBalance(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = parseValidDecimal(trimmed, {
    maxDecimals: 2,
    allowZero: true,
    allowNegative: true,
  });
  if (parsed === null) {
    return null;
  }
  const unsigned = parsed.startsWith('-') ? parsed.slice(1) : parsed;
  const intPart = unsigned.split('.')[0] ?? '';
  if (intPart.length > 15) {
    return null;
  }
  return parsed;
}

export interface MappedFormErrors {
  readonly formError: string | null;
  readonly fieldErrors: Record<string, string>;
}

/**
 * Converts a backend or client `ApiError` into user-safe form and field-level error messages
 * without exposing raw server stack traces or internal database details.
 */
export function mapApiErrorToFormState(
  err: unknown,
  fallbackMessage: string
): MappedFormErrors {
  if (!isApiError(err)) {
    return { formError: fallbackMessage, fieldErrors: {} };
  }

  const mappedFields: Record<string, string> = {};
  for (const detail of err.fieldErrors) {
    if (detail.field && detail.message && !mappedFields[detail.field]) {
      mappedFields[detail.field] = detail.message;
    }
  }

  switch (err.errorCode) {
    case 'INVALID_CREDENTIALS':
      return {
        formError: 'Invalid email or password. Please check your credentials and try again.',
        fieldErrors: mappedFields,
      };
    case 'EMAIL_ALREADY_EXISTS':
      return {
        formError: 'An account with this email already exists. Please sign in instead.',
        fieldErrors: { email: 'This email address is already registered.', ...mappedFields },
      };
    case 'ALREADY_ONBOARDED':
      return {
        formError: 'Your business workspace is already configured. Syncing your workspace...',
        fieldErrors: mappedFields,
      };
    case 'UNSUPPORTED_BASE_CURRENCY':
      return {
        formError: err.message,
        fieldErrors: {
          baseCurrency: 'Select one of INR, USD, EUR, GBP, SGD, or AED.',
          ...mappedFields,
        },
      };
    case 'INVALID_MONETARY_PRECISION':
      return {
        formError: err.message,
        fieldErrors: {
          openingBalanceAmount: 'Enter a valid amount with at most 2 decimal places.',
          ...mappedFields,
        },
      };
    case 'INVALID_OPENING_BALANCE_DATE':
      return {
        formError: err.message,
        fieldErrors: {
          openingBalanceDate: 'Opening balance date cannot be in the future (UTC).',
          ...mappedFields,
        },
      };
    case 'NETWORK_UNAVAILABLE':
    case 'REQUEST_TIMEOUT':
      return {
        formError: 'Unable to connect to ExFlow right now. Check your connection and try again.',
        fieldErrors: {},
      };
    case 'MISSING_API_BASE_URL':
    case 'INVALID_API_BASE_URL':
      return {
        formError: 'API connection URL is not configured cleanly for this environment.',
        fieldErrors: {},
      };
    case 'INTERNAL_SERVER_ERROR':
      return {
        formError: 'Something went wrong on our end. Please try again in a moment.',
        fieldErrors: {},
      };
    default:
      return {
        formError: err.message || fallbackMessage,
        fieldErrors: mappedFields,
      };
  }
}
