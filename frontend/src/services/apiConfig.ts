import { ApiError } from './apiErrors';

const API_VERSION_PREFIX = '/api/v1';

export const API_ENDPOINTS = {
  auth: {
    register: `${API_VERSION_PREFIX}/auth/register`,
    login: `${API_VERSION_PREFIX}/auth/login`,
  },
  owner: {
    me: `${API_VERSION_PREFIX}/owner/me`,
    password: `${API_VERSION_PREFIX}/owner/password`,
  },
  onboarding: {
    business: `${API_VERSION_PREFIX}/onboarding/business`,
  },
  business: {
    configuration: `${API_VERSION_PREFIX}/business/configuration`,
    profile: `${API_VERSION_PREFIX}/business/profile`,
    displayCurrency: `${API_VERSION_PREFIX}/business/display-currency`,
  },
  categories: {
    root: `${API_VERSION_PREFIX}/categories`,
  },
  transactions: {
    root: `${API_VERSION_PREFIX}/transactions`,
    byId: (transactionId: number | string) =>
      `${API_VERSION_PREFIX}/transactions/${encodeURIComponent(String(transactionId))}`,
  },
  dashboard: {
    summary: `${API_VERSION_PREFIX}/dashboard/summary`,
  },
  analytics: {
    overview: `${API_VERSION_PREFIX}/analytics/overview`,
    trends: `${API_VERSION_PREFIX}/analytics/trends`,
    categories: `${API_VERSION_PREFIX}/analytics/categories`,
  },
  receivables: {
    root: `${API_VERSION_PREFIX}/receivables`,
    summary: `${API_VERSION_PREFIX}/receivables/summary`,
    byId: (id: number | string) =>
      `${API_VERSION_PREFIX}/receivables/${encodeURIComponent(String(id))}`,
    payments: (id: number | string) =>
      `${API_VERSION_PREFIX}/receivables/${encodeURIComponent(String(id))}/payments`,
    reversePayment: (id: number | string, paymentId: number | string) =>
      `${API_VERSION_PREFIX}/receivables/${encodeURIComponent(String(id))}/payments/${encodeURIComponent(String(paymentId))}/reverse`,
    cancel: (id: number | string) =>
      `${API_VERSION_PREFIX}/receivables/${encodeURIComponent(String(id))}/cancel`,
  },
  payables: {
    root: `${API_VERSION_PREFIX}/payables`,
    summary: `${API_VERSION_PREFIX}/payables/summary`,
    byId: (id: number | string) =>
      `${API_VERSION_PREFIX}/payables/${encodeURIComponent(String(id))}`,
    payments: (id: number | string) =>
      `${API_VERSION_PREFIX}/payables/${encodeURIComponent(String(id))}/payments`,
    reversePayment: (id: number | string, paymentId: number | string) =>
      `${API_VERSION_PREFIX}/payables/${encodeURIComponent(String(id))}/payments/${encodeURIComponent(String(paymentId))}/reverse`,
    cancel: (id: number | string) =>
      `${API_VERSION_PREFIX}/payables/${encodeURIComponent(String(id))}/cancel`,
  },
} as const;

export function normalizeAndValidateApiBaseUrl(rawValue: string | undefined): string {
  const trimmed = rawValue?.trim() ?? '';
  if (!trimmed) {
    throw new ApiError({
      kind: 'CONFIG_ERROR',
      errorCode: 'MISSING_API_BASE_URL',
      message:
        'VITE_API_BASE_URL is not configured. Define VITE_API_BASE_URL in your Vite environment before making backend API requests.',
    });
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch (cause) {
    throw new ApiError({
      kind: 'CONFIG_ERROR',
      errorCode: 'INVALID_API_BASE_URL',
      message: 'VITE_API_BASE_URL must be a valid absolute http or https URL.',
      cause,
    });
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ApiError({
      kind: 'CONFIG_ERROR',
      errorCode: 'INVALID_API_BASE_URL',
      message: 'VITE_API_BASE_URL must use http:// or https://.',
    });
  }

  if (parsed.username || parsed.password) {
    throw new ApiError({
      kind: 'CONFIG_ERROR',
      errorCode: 'INVALID_API_BASE_URL',
      message: 'VITE_API_BASE_URL must not contain embedded credentials.',
    });
  }

  if (parsed.search || parsed.hash) {
    throw new ApiError({
      kind: 'CONFIG_ERROR',
      errorCode: 'INVALID_API_BASE_URL',
      message: 'VITE_API_BASE_URL must not contain query strings or URL fragments.',
    });
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${normalizedPath}`;
}

export function getApiBaseUrl(): string {
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_API_BASE_URL
      : undefined;
  return normalizeAndValidateApiBaseUrl(envUrl);
}
