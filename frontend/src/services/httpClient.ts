import { getApiBaseUrl } from './apiConfig';
import { ApiError, isApiError, parseBackendErrorResponse } from './apiErrors';
import { authTokenStore } from './authTokenStore';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type AuthRequirement = 'required' | 'public' | 'optional';

export type QueryParamValue = string | number | boolean | null | undefined;

export interface HttpRequestOptions {
  readonly query?: Record<string, QueryParamValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly auth?: AuthRequirement;
}

export interface HttpClientDependencies {
  readonly getBaseUrl: () => string;
  readonly getAccessToken: () => string | null;
  readonly isTokenExpired?: () => boolean;
  readonly onUnauthorized?: (error: ApiError) => void;
  readonly fetchImpl?: typeof fetch;
  readonly defaultTimeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Keys whose JSON numeric values originate from Java BigDecimal (DECIMAL(19,4) / DECIMAL(19,8))
 * and must be preserved as exact decimal strings without IEEE-754 float64 rounding.
 */
const BIGDECIMAL_JSON_KEYS = new Set([
  'amount',
  'amountBase',
  'originalAmount',
  'exchangeRateToBase',
  'openingBalanceAmount',
  'openingBalanceBase',
  'calculatedBalanceBase',
  'currentMonthExpensesBase',
  'calculatedBalance',
  'currentMonthExpenses',
  'totalIncomeBase',
  'totalExpensesBase',
  'netCashFlowBase',
  'netCashMovementBase',
  'averageMonthlyExpensesBase',
  'totalIncome',
  'totalExpenses',
  'netCashFlow',
  'netCashMovement',
  'averageMonthlyExpenses',
  'currentPeriodExpensesBase',
  'previousPeriodExpensesBase',
  'absoluteChangeBase',
  'percentageChange',
  'currentPeriodExpenses',
  'previousPeriodExpenses',
  'absoluteChange',
  'incomeBase',
  'expenseBase',
  'netMovementBase',
  'income',
  'expense',
  'netMovement',
  'totalQualifyingExpensesBase',
  'displayTotalQualifyingExpenses',
  'totalAmountBase',
  'percentageShare',
  'settledAmount',
  'outstandingAmount',
  'paymentAmount',
  'totalOriginal',
  'totalSettled',
  'totalOutstanding',
  'overdueOutstanding',
  'totalOriginalBaseCurrencyOnly',
  'totalSettledBaseCurrencyOnly',
  'totalOutstandingBaseCurrencyOnly',
  'overdueOutstandingBaseCurrencyOnly',
  'displayAmount',
  'rate',
]);

/**
 * Quote-aware RFC-8259 scanner that quotes raw unquoted numeric tokens associated with
 * known Java BigDecimal property keys prior to JSON.parse, preserving exact scale and digits.
 */
export function parsePrecisionSafeJson<T>(rawText: string): T {
  const transformed = quoteBigDecimalNumbers(rawText);
  return JSON.parse(transformed) as T;
}

function quoteBigDecimalNumbers(text: string): string {
  let out = '';
  let i = 0;
  let lastStringKey: string | null = null;
  let expectingValueForBigDecimal = false;

  while (i < text.length) {
    const ch = text[i];

    if (ch === '"') {
      const start = i;
      i += 1;
      let decodedKey = '';
      while (i < text.length) {
        const inner = text[i];
        if (inner === '\\' && i + 1 < text.length) {
          decodedKey += text[i + 1];
          i += 2;
          continue;
        }
        if (inner === '"') {
          i += 1;
          break;
        }
        decodedKey += inner;
        i += 1;
      }
      const rawLiteral = text.slice(start, i);
      out += rawLiteral;

      // Check whether this string literal is immediately followed by ':' (making it an object key)
      let lookahead = i;
      while (lookahead < text.length && /\s/.test(text[lookahead])) {
        lookahead += 1;
      }
      if (lookahead < text.length && text[lookahead] === ':') {
        lastStringKey = decodedKey;
      } else {
        lastStringKey = null;
      }
      expectingValueForBigDecimal = false;
      continue;
    }

    if (ch === ':') {
      out += ch;
      expectingValueForBigDecimal =
        lastStringKey !== null && BIGDECIMAL_JSON_KEYS.has(lastStringKey);
      lastStringKey = null;
      i += 1;
      continue;
    }

    if (/\s/.test(ch)) {
      out += ch;
      i += 1;
      continue;
    }

    if (expectingValueForBigDecimal && (ch === '-' || (ch >= '0' && ch <= '9'))) {
      const numStart = i;
      if (text[i] === '-') {
        i += 1;
      }
      while (i < text.length && text[i] >= '0' && text[i] <= '9') {
        i += 1;
      }
      if (i < text.length && text[i] === '.') {
        i += 1;
        while (i < text.length && text[i] >= '0' && text[i] <= '9') {
          i += 1;
        }
      }
      if (i < text.length && (text[i] === 'e' || text[i] === 'E')) {
        i += 1;
        if (i < text.length && (text[i] === '+' || text[i] === '-')) {
          i += 1;
        }
        while (i < text.length && text[i] >= '0' && text[i] <= '9') {
          i += 1;
        }
      }
      const numericToken = text.slice(numStart, i);
      out += `"${numericToken}"`;
      expectingValueForBigDecimal = false;
      continue;
    }

    expectingValueForBigDecimal = false;
    lastStringKey = null;
    out += ch;
    i += 1;
  }

  return out;
}

export class HttpClient {
  private readonly getBaseUrl: () => string;
  private readonly getAccessToken: () => string | null;
  private readonly isTokenExpired?: () => boolean;
  private unauthorizedHandler?: (error: ApiError) => void;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultTimeoutMs: number;
  private lastHandledUnauthorizedKey: string | null | undefined = undefined;

  constructor(deps: HttpClientDependencies) {
    this.getBaseUrl = deps.getBaseUrl;
    this.getAccessToken = deps.getAccessToken;
    this.isTokenExpired = deps.isTokenExpired;
    this.unauthorizedHandler = deps.onUnauthorized;
    this.fetchImpl = deps.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
    this.defaultTimeoutMs = deps.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  setUnauthorizedHandler(handler: ((error: ApiError) => void) | undefined): void {
    this.unauthorizedHandler = handler;
    this.lastHandledUnauthorizedKey = undefined;
  }

  private notifyUnauthorizedOnce(tokenUsed: string | null, error: ApiError): void {
    const tokenKey = tokenUsed ?? '__NO_TOKEN__';
    if (this.lastHandledUnauthorizedKey === tokenKey) {
      return;
    }
    this.lastHandledUnauthorizedKey = tokenKey;
    this.unauthorizedHandler?.(error);
  }

  async request<T>(
    method: HttpMethod,
    path: string,
    options: HttpRequestOptions = {}
  ): Promise<T> {
    const baseUrl = this.getBaseUrl();
    const requestUrl = buildRequestUrl(baseUrl, path, options.query);
    const authMode: AuthRequirement = options.auth ?? 'required';

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(options.headers ?? {}),
    };

    let tokenUsed: string | null = null;
    if (authMode !== 'public') {
      const token = this.getAccessToken();
      if (!token) {
        if (authMode === 'required') {
          const expired = this.isTokenExpired?.() ?? false;
          const missingAuthErr = new ApiError({
            kind: 'HTTP_ERROR',
            status: 401,
            errorCode: expired ? 'TOKEN_EXPIRED' : 'UNAUTHORIZED',
            message: expired
              ? 'Your authentication session has expired. Please sign in again.'
              : 'Authentication is required before calling this endpoint.',
            path,
          });
          this.notifyUnauthorizedOnce(null, missingAuthErr);
          throw missingAuthErr;
        }
      } else {
        tokenUsed = token;
        if (this.lastHandledUnauthorizedKey !== undefined && this.lastHandledUnauthorizedKey !== token) {
          this.lastHandledUnauthorizedKey = undefined;
        }
        headers.Authorization = `Bearer ${token}`;
      }
    }

    let serializedBody: string | undefined;
    if (options.body !== undefined) {
      headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
      serializedBody = JSON.stringify(options.body);
    }

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    let timedOut = false;

    const onExternalAbort = () => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        throw new ApiError({
          kind: 'ABORTED',
          errorCode: 'REQUEST_ABORTED',
          message: 'Request was cancelled before dispatch.',
          path,
        });
      }
      options.signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timeoutHandle =
      timeoutMs > 0
        ? globalThis.setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, timeoutMs)
        : undefined;

    try {
      const response = await this.fetchImpl(requestUrl, {
        method,
        headers,
        body: serializedBody,
        signal: controller.signal,
        credentials: 'omit',
      });

      const rawText = await response.text();

      if (!response.ok) {
        const apiError = parseBackendErrorResponse(response.status, rawText, path);
        if (apiError.isUnauthorized && authMode !== 'public') {
          this.notifyUnauthorizedOnce(tokenUsed, apiError);
        }
        throw apiError;
      }

      if (response.status === 204 || rawText.trim().length === 0) {
        return undefined as T;
      }

      try {
        return parsePrecisionSafeJson<T>(rawText);
      } catch (cause) {
        throw new ApiError({
          kind: 'PARSE_ERROR',
          status: response.status,
          errorCode: 'INVALID_JSON_RESPONSE',
          message: 'Server returned a malformed JSON response.',
          path,
          cause,
        });
      }
    } catch (err) {
      if (isApiError(err)) {
        throw err;
      }
      if (timedOut) {
        throw new ApiError({
          kind: 'TIMEOUT_ERROR',
          errorCode: 'REQUEST_TIMEOUT',
          message: 'The backend request timed out.',
          path,
          cause: err,
        });
      }
      if (controller.signal.aborted || isAbortDomError(err)) {
        throw new ApiError({
          kind: 'ABORTED',
          errorCode: 'REQUEST_ABORTED',
          message: 'The request was cancelled.',
          path,
          cause: err,
        });
      }
      throw new ApiError({
        kind: 'NETWORK_ERROR',
        errorCode: 'NETWORK_UNAVAILABLE',
        message: 'Unable to reach the ExFlow backend service.',
        path,
        cause: err,
      });
    } finally {
      if (timeoutHandle !== undefined) {
        globalThis.clearTimeout(timeoutHandle);
      }
      if (options.signal) {
        options.signal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  get<T>(path: string, options?: Omit<HttpRequestOptions, 'body'>): Promise<T> {
    return this.request<T>('GET', path, options);
  }

  post<T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'body'>): Promise<T> {
    return this.request<T>('POST', path, { ...options, body });
  }

  put<T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'body'>): Promise<T> {
    return this.request<T>('PUT', path, { ...options, body });
  }

  patch<T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'body'>): Promise<T> {
    return this.request<T>('PATCH', path, { ...options, body });
  }

  delete<T = void>(path: string, options?: Omit<HttpRequestOptions, 'body'>): Promise<T> {
    return this.request<T>('DELETE', path, options);
  }
}

export function createHttpClient(deps: HttpClientDependencies): HttpClient {
  return new HttpClient(deps);
}

export const httpClient = createHttpClient({
  getBaseUrl: getApiBaseUrl,
  getAccessToken: () => authTokenStore.getToken(),
  isTokenExpired: () => authTokenStore.isExpired(),
});

function buildRequestUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, QueryParamValue>
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const full = `${baseUrl}${normalizedPath}`;
  if (!query) {
    return full;
  }

  const params = new URLSearchParams();
  for (const [key, val] of Object.entries(query)) {
    if (val === undefined || val === null) {
      continue;
    }
    params.set(key, String(val));
  }

  const serialized = params.toString();
  return serialized.length > 0 ? `${full}?${serialized}` : full;
}

function isAbortDomError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}
