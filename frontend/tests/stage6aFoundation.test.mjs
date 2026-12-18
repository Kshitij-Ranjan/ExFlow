import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const FRONTEND_DIR = '/Users/kshitij/MyFolder/Codes/Projects/ExFlow/frontend';
const COMPILED_OUT = '/tmp/exflow-stage6a-unit-out';

fs.rmSync(COMPILED_OUT, { recursive: true, force: true });
fs.mkdirSync(COMPILED_OUT, { recursive: true });

// Compile Stage 6A service modules using the project's exact TypeScript compiler cleanly into /tmp
execFileSync(
  path.join(FRONTEND_DIR, 'node_modules/.bin/tsc'),
  [
    '--outDir',
    COMPILED_OUT,
    '--module',
    'ES2022',
    '--moduleResolution',
    'bundler',
    '--target',
    'ES2022',
    '--strict',
    '--skipLibCheck',
    path.join(FRONTEND_DIR, 'src/vite-env.d.ts'),
    path.join(FRONTEND_DIR, 'src/services/apiConfig.ts'),
    path.join(FRONTEND_DIR, 'src/services/apiErrors.ts'),
    path.join(FRONTEND_DIR, 'src/services/apiTypes.ts'),
    path.join(FRONTEND_DIR, 'src/services/authTokenStore.ts'),
    path.join(FRONTEND_DIR, 'src/services/httpClient.ts'),
    path.join(FRONTEND_DIR, 'src/utils/decimal.ts'),
    path.join(FRONTEND_DIR, 'src/utils/currency.ts'),
    path.join(FRONTEND_DIR, 'src/utils/authFormErrors.ts'),
    path.join(FRONTEND_DIR, 'src/types/dashboard.ts'),
    path.join(FRONTEND_DIR, 'src/types/transactions.ts'),
    path.join(FRONTEND_DIR, 'src/services/transactionsAdapter.ts'),
    path.join(FRONTEND_DIR, 'src/services/dashboardAdapter.ts'),
    path.join(FRONTEND_DIR, 'src/services/dashboardService.ts'),
    path.join(FRONTEND_DIR, 'src/services/settingsAdapter.ts'),
    path.join(FRONTEND_DIR, 'src/services/analyticsService.ts'),
    path.join(FRONTEND_DIR, 'src/pages/analytics/types/analytics.ts'),
    path.join(FRONTEND_DIR, 'src/pages/analytics/adapters/analyticsAdapter.ts'),
    path.join(FRONTEND_DIR, 'src/services/obligationService.ts'),
    path.join(FRONTEND_DIR, 'src/pages/receivables-payables/types/obligations.ts'),
    path.join(FRONTEND_DIR, 'src/pages/receivables-payables/adapters/obligationsAdapter.ts'),
    path.join(FRONTEND_DIR, 'src/hooks/useAppRoute.ts'),
    path.join(FRONTEND_DIR, 'src/hooks/useTransactionQueryState.ts'),
  ],
  { stdio: 'pipe' }
);
function rewriteCompiledImports(dirPath) {
  for (const dirEntry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullEntry = path.join(dirPath, dirEntry.name);
    if (dirEntry.isDirectory()) {
      rewriteCompiledImports(fullEntry);
    } else if (dirEntry.name.endsWith('.js')) {
      const updated = fs
        .readFileSync(fullEntry, 'utf8')
        .replace(/from '(\.\.?\/[^']+)'/g, "from '$1.js'");
      fs.writeFileSync(fullEntry, updated);
    }
  }
}
rewriteCompiledImports(COMPILED_OUT);
fs.writeFileSync(path.join(COMPILED_OUT, 'package.json'), JSON.stringify({ type: 'module' }));
fs.symlinkSync(path.join(FRONTEND_DIR, 'node_modules'), path.join(COMPILED_OUT, 'node_modules'));

const { API_ENDPOINTS, normalizeAndValidateApiBaseUrl } = await import(
  pathToFileURL(path.join(COMPILED_OUT, 'services/apiConfig.js')).href
);
const {
  formatMoney,
  getCurrencyMinorUnitDigits,
  FOREIGN_TRANSACTION_CURRENCY_OPTIONS,
} = await import(pathToFileURL(path.join(COMPILED_OUT, 'utils/currency.js')).href);
const {
  mapCategoryResponseToRecord,
  mapFilterQueryToApiParams,
  mapTransactionDetailDtoToLedger,
  mapTransactionPageDtoToResult,
  mapUpsertInputToApiRequest,
  mapTransactionApiError,
} = await import(pathToFileURL(path.join(COMPILED_OUT, 'services/transactionsAdapter.js')).href);
const {
  mapDashboardSummaryDtoToView,
  mapDashboardApiError,
} = await import(pathToFileURL(path.join(COMPILED_OUT, 'services/dashboardAdapter.js')).href);
const {
  mapBusinessConfigDtoToView,
  mapSettingsApiError,
} = await import(pathToFileURL(path.join(COMPILED_OUT, 'services/settingsAdapter.js')).href);
const {
  mapAnalyticsOverviewDto,
  mapAnalyticsTrendsDto,
  mapAnalyticsCategoriesDto,
  computeDecimalVisualRatio,
  findMaxPositiveDecimalString,
  mapAnalyticsApiError,
} = await import(
  pathToFileURL(path.join(COMPILED_OUT, 'pages/analytics/adapters/analyticsAdapter.js')).href
);
const {
  mapObligationFilterToParams,
  mapPageDtoToView,
  mapDetailDtoToView,
  mapObligationApiError,
} = await import(
  pathToFileURL(path.join(COMPILED_OUT, 'pages/receivables-payables/adapters/obligationsAdapter.js')).href
);
const {
  DEFAULT_URL_QUERY_STATE,
  parseTransactionUrlQuery,
  serializeTransactionUrlQuery,
} = await import(pathToFileURL(path.join(COMPILED_OUT, 'hooks/useTransactionQueryState.js')).href);
const { ApiError, parseBackendErrorResponse } = await import(
  pathToFileURL(path.join(COMPILED_OUT, 'services/apiErrors.js')).href
);
const {
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_EXPIRES_AT_STORAGE_KEY,
  createSessionAuthTokenStore,
} = await import(pathToFileURL(path.join(COMPILED_OUT, 'services/authTokenStore.js')).href);
const { createHttpClient, parsePrecisionSafeJson } = await import(
  pathToFileURL(path.join(COMPILED_OUT, 'services/httpClient.js')).href
);
const {
  validateSignedOpeningBalance,
  mapApiErrorToFormState,
  BASE_CURRENCY_SET,
} = await import(pathToFileURL(path.join(COMPILED_OUT, 'utils/authFormErrors.js')).href);
const { resolveRouteFromPathname, isPublicAppRoute, isWorkspaceAppRoute } = await import(
  pathToFileURL(path.join(COMPILED_OUT, 'hooks/useAppRoute.js')).href
);

function makeFakeJwt(expSeconds) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: '1', exp: expSeconds })).toString('base64url');
  return `${header}.${payload}.fakesig`;
}

test('apiConfig validates VITE_API_BASE_URL and exposes all approved /api/v1 routes', () => {
  assert.equal(normalizeAndValidateApiBaseUrl('http://localhost:8080/'), 'http://localhost:8080');
  assert.equal(normalizeAndValidateApiBaseUrl('https://api.exflow.example/subpath/'), 'https://api.exflow.example/subpath');

  assert.throws(() => normalizeAndValidateApiBaseUrl(undefined), (e) => e instanceof ApiError && e.errorCode === 'MISSING_API_BASE_URL');
  assert.throws(() => normalizeAndValidateApiBaseUrl('   '), (e) => e instanceof ApiError && e.errorCode === 'MISSING_API_BASE_URL');
  assert.throws(() => normalizeAndValidateApiBaseUrl('not-a-url'), (e) => e instanceof ApiError && e.errorCode === 'INVALID_API_BASE_URL');
  assert.throws(() => normalizeAndValidateApiBaseUrl('ftp://localhost:8080'), (e) => e instanceof ApiError && e.errorCode === 'INVALID_API_BASE_URL');
  assert.throws(() => normalizeAndValidateApiBaseUrl('https://user:pass@example.com'), (e) => e instanceof ApiError && e.errorCode === 'INVALID_API_BASE_URL');
  assert.throws(() => normalizeAndValidateApiBaseUrl('https://example.com?foo=1'), (e) => e instanceof ApiError && e.errorCode === 'INVALID_API_BASE_URL');

  assert.equal(API_ENDPOINTS.auth.register, '/api/v1/auth/register');
  assert.equal(API_ENDPOINTS.auth.login, '/api/v1/auth/login');
  assert.equal(API_ENDPOINTS.owner.me, '/api/v1/owner/me');
  assert.equal(API_ENDPOINTS.onboarding.business, '/api/v1/onboarding/business');
  assert.equal(API_ENDPOINTS.business.configuration, '/api/v1/business/configuration');
  assert.equal(API_ENDPOINTS.business.displayCurrency, '/api/v1/business/display-currency');
  assert.equal(API_ENDPOINTS.categories.root, '/api/v1/categories');
  assert.equal(API_ENDPOINTS.transactions.root, '/api/v1/transactions');
  assert.equal(API_ENDPOINTS.transactions.byId(42), '/api/v1/transactions/42');
  assert.equal(API_ENDPOINTS.dashboard.summary, '/api/v1/dashboard/summary');
});

test('parsePrecisionSafeJson preserves 19-digit DECIMAL(19,4) & DECIMAL(19,8) values without float rounding', () => {
  const raw = JSON.stringify({
    id: 42,
    description: 'Note: "amountBase": 999 inside text must stay intact',
    originalAmount: '__BIG1__',
    amountBase: '__BIG2__',
    exchangeRateToBase: '__FX__',
    page: 1,
    size: 20,
  })
    .replace('"__BIG1__"', '123456789012345.6789')
    .replace('"__BIG2__"', '-50000.00')
    .replace('"__FX__"', '84.65000000');

  const parsed = parsePrecisionSafeJson(raw);
  assert.equal(parsed.id, 42);
  assert.equal(parsed.page, 1);
  assert.equal(parsed.size, 20);
  assert.equal(parsed.description, 'Note: "amountBase": 999 inside text must stay intact');
  assert.equal(parsed.originalAmount, '123456789012345.6789');
  assert.equal(parsed.amountBase, '-50000.00');
  assert.equal(parsed.exchangeRateToBase, '84.65000000');
});

function createMockSessionStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(k) {
      map.delete(k);
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    _keys() {
      return Array.from(map.keys());
    },
  };
}

test('sessionStorage token store persists across simulated reload, validates malformed/expired data, and clears cleanly', () => {
  const storage = createMockSessionStorage();
  const store1 = createSessionAuthTokenStore(storage);
  const baseNow = 1_765_000_000_000;
  const futureExpSec = Math.floor(baseNow / 1000) + 1200;
  const token = makeFakeJwt(futureExpSec);

  assert.equal(store1.getToken(baseNow), null);
  store1.setToken(token, 600, baseNow);

  // Uses only minimum namespaced sessionStorage keys (no passwords, no owner profile, no localStorage)
  assert.deepEqual(storage._keys().sort(), [
    AUTH_TOKEN_STORAGE_KEY,
    AUTH_EXPIRES_AT_STORAGE_KEY,
  ]);
  assert.equal(AUTH_TOKEN_STORAGE_KEY, 'exflow.auth.accessToken');
  assert.equal(AUTH_EXPIRES_AT_STORAGE_KEY, 'exflow.auth.expiresAt');
  assert.equal(storage.getItem(AUTH_TOKEN_STORAGE_KEY), token);

  // Simulated browser refresh: brand-new store instance backed by same sessionStorage recovers token
  const storeAfterReload = createSessionAuthTokenStore(storage);
  assert.equal(storeAfterReload.getToken(baseNow + 10_000), token);
  assert.equal(storeAfterReload.hasSession(baseNow + 10_000), true);

  // Expiration past 600s clears both keys automatically
  assert.equal(storeAfterReload.getToken(baseNow + 601_000), null);
  assert.deepEqual(storage._keys(), []);
  assert.equal(storeAfterReload.isExpired(baseNow + 601_000), true);

  // Malformed token strings or corrupt expiresAt are safely rejected and auto-cleared
  storage.setItem(AUTH_TOKEN_STORAGE_KEY, 'not-a-jwt');
  storage.setItem(AUTH_EXPIRES_AT_STORAGE_KEY, String(baseNow + 60_000));
  assert.equal(storeAfterReload.readTokenState(baseNow), 'INVALID');
  assert.deepEqual(storage._keys(), []);

  storage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  storage.setItem(AUTH_EXPIRES_AT_STORAGE_KEY, 'not-a-number');
  assert.equal(storeAfterReload.readTokenState(baseNow), 'INVALID');
  assert.deepEqual(storage._keys(), []);

  // Logout clear removes both stored keys
  storeAfterReload.setToken(token, 600, baseNow);
  assert.equal(storeAfterReload.getToken(baseNow), token);
  storeAfterReload.clear();
  assert.deepEqual(storage._keys(), []);
  assert.equal(storeAfterReload.getToken(baseNow), null);
});

test('httpClient attaches Bearer token only on protected routes, omits on public, handles all HTTP methods, and deduplicates concurrent 401s', async () => {
  const capturedCalls = [];
  const storage = createMockSessionStorage();
  const store = createSessionAuthTokenStore(storage);
  const validToken = makeFakeJwt(Math.floor(Date.now() / 1000) + 3600);

  let unauthorizedEvents = 0;
  const client = createHttpClient({
    getBaseUrl: () => 'http://localhost:8080',
    getAccessToken: () => store.getToken(),
    isTokenExpired: () => store.isExpired(),
    onUnauthorized: () => {
      unauthorizedEvents += 1;
    },
    fetchImpl: async (url, init) => {
      capturedCalls.push({ url, method: init.method, headers: init.headers, body: init.body });
      if (url.endsWith('/api/v1/transactions/7') && init.method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      if (url.includes('/api/v1/auth/login')) {
        return new Response(
          JSON.stringify({
            timestamp: '2026-12-16T00:00:00Z',
            status: 401,
            errorCode: 'INVALID_CREDENTIALS',
            message: 'Invalid email or password.',
            path: '/api/v1/auth/login',
            fieldErrors: [],
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/v1/force-401')) {
        return new Response(
          JSON.stringify({
            timestamp: '2026-12-16T00:00:00Z',
            status: 401,
            errorCode: 'INVALID_TOKEN',
            message: 'Token revoked.',
            path: '/api/v1/force-401',
            fieldErrors: [],
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ calculatedBalanceBase: 25000.5 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });

  // Protected request without token fails fast with 401 UNAUTHORIZED without calling fetch
  await assert.rejects(
    () => client.get('/api/v1/owner/me'),
    (e) => e instanceof ApiError && e.status === 401 && e.errorCode === 'UNAUTHORIZED'
  );
  assert.equal(capturedCalls.length, 0);
  assert.equal(unauthorizedEvents, 1);

  // Store token in sessionStorage, then execute public login -> must NOT attach Authorization or clear session on 401 INVALID_CREDENTIALS
  store.setToken(validToken, 3600);
  await assert.rejects(
    () => client.post('/api/v1/auth/login', { email: 'a@b.test', password: 'bad' }, { auth: 'public' }),
    (e) => e instanceof ApiError && e.status === 401 && e.errorCode === 'INVALID_CREDENTIALS'
  );
  assert.equal(capturedCalls[0].headers.Authorization, undefined);
  assert.equal(store.getToken(), validToken);
  assert.equal(unauthorizedEvents, 1);

  // Protected GET with query params attaches Bearer token and preserves BigDecimal strings
  const summary = await client.get('/api/v1/dashboard/summary', {
    query: { displayCurrency: 'USD', omitted: undefined },
  });
  assert.equal(summary.calculatedBalanceBase, '25000.5');
  assert.equal(capturedCalls[1].url, 'http://localhost:8080/api/v1/dashboard/summary?displayCurrency=USD');
  assert.equal(capturedCalls[1].headers.Authorization, `Bearer ${validToken}`);

  // Empty 204 DELETE response resolves cleanly
  const delRes = await client.delete('/api/v1/transactions/7');
  assert.equal(delRes, undefined);
  assert.equal(capturedCalls[2].method, 'DELETE');

  // Concurrent 401 responses for the same token trigger onUnauthorized ONLY ONCE
  await Promise.allSettled([
    client.get('/api/v1/force-401/a'),
    client.get('/api/v1/force-401/b'),
    client.get('/api/v1/force-401/c'),
  ]);
  assert.equal(unauthorizedEvents, 2);
});

test('httpClient handles backend validation errors, malformed responses, network failures, and AbortController cancellation', async () => {
  const err400 = parseBackendErrorResponse(
    400,
    JSON.stringify({
      timestamp: '2026-12-16T00:00:00Z',
      status: 400,
      errorCode: 'UNSUPPORTED_BASE_CURRENCY',
      message: 'Unsupported business base currency.',
      path: '/api/v1/onboarding/business',
      fieldErrors: [{ field: 'baseCurrency', message: 'Must be INR, USD, EUR, GBP, SGD, or AED.' }],
    }),
    '/api/v1/onboarding/business'
  );
  assert.equal(err400.errorCode, 'UNSUPPORTED_BASE_CURRENCY');
  assert.equal(err400.fieldErrors.length, 1);
  assert.equal(err400.isRetryable, false);

  const errHtml = parseBackendErrorResponse(502, '<html>Bad Gateway</html>', '/api/v1/transactions');
  assert.equal(errHtml.errorCode, 'INTERNAL_SERVER_ERROR');
  assert.equal(errHtml.status, 502);
  assert.equal(errHtml.isRetryable, true);

  // Network failure
  const netClient = createHttpClient({
    getBaseUrl: () => 'http://localhost:8080',
    getAccessToken: () => 'tok',
    fetchImpl: async () => {
      throw new TypeError('Failed to fetch');
    },
  });
  await assert.rejects(
    () => netClient.get('/api/v1/categories'),
    (e) => e instanceof ApiError && e.kind === 'NETWORK_ERROR' && e.isRetryable
  );

  // Pre-aborted AbortController
  const abortController = new AbortController();
  abortController.abort();
  await assert.rejects(
    () => netClient.get('/api/v1/categories', { signal: abortController.signal }),
    (e) => e instanceof ApiError && e.kind === 'ABORTED' && e.errorCode === 'REQUEST_ABORTED'
  );

  // In-flight AbortController abort
  const slowClient = createHttpClient({
    getBaseUrl: () => 'http://localhost:8080',
    getAccessToken: () => 'tok',
    fetchImpl: (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          const abortErr = new Error('The operation was aborted.');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      }),
  });
  const liveCtrl = new AbortController();
  setTimeout(() => liveCtrl.abort(), 30);
  await assert.rejects(
    () => slowClient.get('/api/v1/categories', { signal: liveCtrl.signal }),
    (e) => e instanceof ApiError && e.kind === 'ABORTED'
  );
});

test('apiTypes contract covers all backend DTO response properties', () => {
  const apiTypesSource = fs.readFileSync(path.join(FRONTEND_DIR, 'src/services/apiTypes.ts'), 'utf8');
  const requiredFields = [
    'accessToken',
    'expiresInSeconds',
    'onboarded',
    'openingBalanceAsOfDate',
    'calculatedBalanceBase',
    'currentMonthExpensesBase',
    'isSystemDefault',
    'isPaymentLinked',
    'linkedObligation',
    'historicalBeforeOpeningBalance',
    'countsTowardBalance',
    'exchangeRateCapturedAt',
    'qualifyingTransactionCount',
    'displayResolution',
    'displaySummary',
    'displayAmounts',
  ];
  for (const field of requiredFields) {
    assert.ok(apiTypesSource.includes(field), `Missing contract field '${field}' in apiTypes.ts`);
  }
});

test('Stage 6B onboarding monetary/currency validation, error mapping, and route helpers work cleanly', () => {
  // Signed opening balance accepts negative, zero, and positive with up to 2 decimals without float drift
  assert.equal(validateSignedOpeningBalance('-50000.00'), '-50000.00');
  assert.equal(validateSignedOpeningBalance('0'), '0');
  assert.equal(validateSignedOpeningBalance('285000.50'), '285000.50');
  assert.equal(validateSignedOpeningBalance('100.123'), null);
  assert.equal(validateSignedOpeningBalance('1'.repeat(16)), null);
  assert.equal(validateSignedOpeningBalance('   '), null);

  assert.deepEqual(Array.from(BASE_CURRENCY_SET).sort(), ['AED', 'EUR', 'GBP', 'INR', 'SGD', 'USD']);

  const credErr = mapApiErrorToFormState(
    new ApiError({ kind: 'HTTP_ERROR', status: 401, errorCode: 'INVALID_CREDENTIALS', message: 'Bad' }),
    'Fallback'
  );
  assert.match(credErr.formError, /Invalid email or password/i);

  const dupEmailErr = mapApiErrorToFormState(
    new ApiError({ kind: 'HTTP_ERROR', status: 409, errorCode: 'EMAIL_ALREADY_EXISTS', message: 'Dup' }),
    'Fallback'
  );
  assert.ok(dupEmailErr.fieldErrors.email);

  // Route classification
  assert.equal(resolveRouteFromPathname('/'), 'home');
  assert.equal(resolveRouteFromPathname('/login'), 'login');
  assert.equal(resolveRouteFromPathname('/register'), 'register');
  assert.equal(resolveRouteFromPathname('/onboarding'), 'onboarding');
  assert.equal(resolveRouteFromPathname('/dashboard'), 'dashboard');
  assert.equal(resolveRouteFromPathname('/transactions'), 'transactions');
  assert.equal(resolveRouteFromPathname('/unknown'), null);
  assert.equal(isPublicAppRoute('home'), true);
  assert.equal(isPublicAppRoute('login'), true);
  assert.equal(isWorkspaceAppRoute('dashboard'), true);
  assert.equal(isWorkspaceAppRoute('transactions'), true);
  assert.equal(isWorkspaceAppRoute('onboarding'), false);
});

test('Stage 6C currency minor-unit formatting, URL query defaults, and DTO-to-UI adapters work with exact precision', () => {
  // Minor-unit scales (JPY=0, KWD=3, INR=2)
  assert.equal(getCurrencyMinorUnitDigits('JPY'), 0);
  assert.equal(getCurrencyMinorUnitDigits('KWD'), 3);
  assert.equal(getCurrencyMinorUnitDigits('INR'), 2);
  assert.ok(FOREIGN_TRANSACTION_CURRENCY_OPTIONS.some((c) => c.code === 'JPY'));
  assert.ok(FOREIGN_TRANSACTION_CURRENCY_OPTIONS.some((c) => c.code === 'KWD'));

  const jpyFormatted = formatMoney('125000', 'JPY');
  assert.ok(jpyFormatted.includes('125,000') && !jpyFormatted.includes('.00'));

  const kwdFormatted = formatMoney('12.345', 'KWD');
  assert.ok(kwdFormatted.includes('12.345'));

  // Large 19-digit precision preserved when formatting (no binary float rounding)
  const hugeFormatted = formatMoney('123456789012345.67', 'USD');
  assert.ok(hugeFormatted.includes('123,456,789,012,345.67'));

  // URL Query defaults & backend contract reconciliation (size default 20, 10|20|50, last_7_days, no this_year)
  assert.equal(DEFAULT_URL_QUERY_STATE.size, 20);
  const parsedCustom = parseTransactionUrlQuery('?range=last_7_days&size=50&type=INCOME&category=42');
  assert.equal(parsedCustom.range, 'last_7_days');
  assert.equal(parsedCustom.size, 50);
  assert.equal(parsedCustom.type, 'INCOME');
  assert.equal(parsedCustom.categoryId, '42');

  const deprecatedParsed = parseTransactionUrlQuery('?range=this_year&size=25');
  assert.equal(deprecatedParsed.range, 'this_month');
  assert.equal(deprecatedParsed.size, 20);
  assert.equal(serializeTransactionUrlQuery(DEFAULT_URL_QUERY_STATE), '');

  // Adapter mapping
  const cat = mapCategoryResponseToRecord({
    id: 14,
    name: 'Customs',
    type: 'EXPENSE',
    isSystemDefault: false,
    createdAt: '2026-12-01T10:00:00Z',
  });
  assert.equal(cat.id, '14');
  assert.equal(cat.isSystemDefault, false);

  const apiParams = mapFilterQueryToApiParams(
    {
      ...DEFAULT_URL_QUERY_STATE,
      search: '  Freight  ',
      categoryId: '14',
      range: 'custom',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
    },
    'USD'
  );
  assert.equal(apiParams.search, 'Freight');
  assert.equal(apiParams.categoryId, 14);
  assert.equal(apiParams.displayCurrency, 'USD');

  const upsertSameCurrency = mapUpsertInputToApiRequest(
    {
      type: 'INCOME',
      description: ' Retainer ',
      categoryId: '2',
      date: '2026-12-10',
      originalAmount: '5000.00',
      originalCurrency: 'INR',
      exchangeRateToBase: '1.0000',
    },
    'INR'
  );
  assert.equal(upsertSameCurrency.description, 'Retainer');
  assert.equal(upsertSameCurrency.categoryId, 2);
  assert.equal(upsertSameCurrency.exchangeRateToBase, undefined);

  const upsertFx = mapUpsertInputToApiRequest(
    {
      type: 'EXPENSE',
      description: 'Cloud Hosting',
      categoryId: '7',
      date: '2026-12-10',
      originalAmount: '149.00',
      originalCurrency: 'usd',
      exchangeRateToBase: '84.65123456',
    },
    'INR'
  );
  assert.equal(upsertFx.originalCurrency, 'USD');
  assert.equal(upsertFx.exchangeRateToBase, '84.65123456');

  const pageResult = mapTransactionPageDtoToResult(
    {
      items: [
        {
          id: 99,
          description: 'Opening Invoice',
          type: 'INCOME',
          categoryId: 1,
          categoryName: 'Sales',
          date: '2026-11-30',
          originalAmount: '9007199254740993.1200',
          originalCurrency: 'INR',
          exchangeRateToBase: '1.00000000',
          exchangeRateSource: 'BASE_CURRENCY',
          exchangeRateCapturedAt: '2026-12-10T10:00:00Z',
          amountBase: '9007199254740993.1200',
          baseCurrency: 'INR',
          historicalBeforeOpeningBalance: true,
          countsTowardBalance: false,
          originType: 'PAYABLE_PAYMENT',
          isPaymentLinked: true,
          displayAmount: null,
          createdAt: '2026-12-10T10:00:00Z',
          updatedAt: '2026-12-10T10:00:00Z',
        },
      ],
      totalFilteredCount: 1,
      totalWorkspaceCount: 1,
      page: 1,
      size: 20,
      totalPages: 1,
      summary: {
        totalIncomeBase: '0.0000',
        totalExpensesBase: '0.0000',
        netCashFlowBase: '0.0000',
        qualifyingTransactionCount: 0,
        openingBalanceAsOfDate: '2026-12-01',
        appliedStartDate: '2026-12-01',
        appliedEndDate: '2026-12-15',
        baseCurrency: 'INR',
        displayResolution: {
          status: 'UNAVAILABLE',
          requestedCurrency: 'USD',
          effectiveCurrency: 'INR',
          conversionApplied: false,
          rate: null,
          source: null,
          timestamp: null,
          unavailabilityReason: 'Unavailable in V1',
        },
        displaySummary: null,
      },
    },
    'custom'
  );
  assert.equal(pageResult.items[0].amountBase, '9007199254740993.1200');
  assert.equal(pageResult.items[0].historicalBeforeOpeningBalance, true);
  assert.equal(pageResult.items[0].isPaymentLinked, true);
  assert.equal(pageResult.summary.qualifyingTransactionCount, 0);
  assert.match(pageResult.summary.appliedRangeLabel, /01 Dec 2026/);

  const detail = mapTransactionDetailDtoToLedger({
    id: 100,
    description: 'Receivable Settlement',
    type: 'INCOME',
    categoryId: 1,
    categoryName: 'Sales',
    date: '2026-12-12',
    originalAmount: '100.0000',
    originalCurrency: 'INR',
    exchangeRateToBase: '1.00000000',
    exchangeRateSource: 'BASE_CURRENCY',
    exchangeRateCapturedAt: '2026-12-12T10:00:00Z',
    amountBase: '100.0000',
    baseCurrency: 'INR',
    historicalBeforeOpeningBalance: false,
    countsTowardBalance: true,
    originType: 'RECEIVABLE_PAYMENT',
    isPaymentLinked: true,
    displayAmount: null,
    createdAt: '2026-12-12T10:00:00Z',
    updatedAt: '2026-12-12T10:00:00Z',
    linkedObligation: { obligationType: 'RECEIVABLE', obligationId: 55, paymentId: 12 },
    displayResolution: {
      status: 'MATCHED',
      requestedCurrency: 'INR',
      effectiveCurrency: 'INR',
      conversionApplied: false,
      rate: null,
      source: null,
      timestamp: null,
      unavailabilityReason: null,
    },
  });
  assert.equal(detail.linkedObligation?.obligationId, '55');
  assert.equal(detail.linkedObligation?.paymentId, '12');

  const dupCatErr = mapTransactionApiError(
    new ApiError({
      kind: 'HTTP_ERROR',
      status: 409,
      errorCode: 'DUPLICATE_CATEGORY',
      message: 'Category already exists',
    }),
    'Fallback'
  );
  assert.equal(dupCatErr.code, 'DUPLICATE_CATEGORY');
  assert.match(dupCatErr.message, /Category already exists/);
});

test('Stage 6D dashboardAdapter preserves large precision decimals, negative/zero balances, Option 3, and retryable error mapping', () => {
  // Large 19-digit precision & negative balance preserved as exact DecimalStrings
  const viewNeg = mapDashboardSummaryDtoToView({
    ownerName: 'Aarav Mehta',
    businessName: 'Mehta Wholesale',
    businessType: 'Wholesale & Distribution',
    baseCurrency: 'INR',
    openingBalanceBase: '-50000.00',
    openingBalanceAsOfDate: '2026-12-01',
    calculatedBalanceBase: '-9007199254740993.12',
    currentMonthExpensesBase: '0.00',
    currentMonthLabel: 'December 2026',
    displayResolution: {
      status: 'UNAVAILABLE',
      requestedCurrency: 'USD',
      effectiveCurrency: 'INR',
      conversionApplied: false,
      rate: null,
      source: null,
      timestamp: null,
      unavailabilityReason: 'Display currency conversion unavailable in V1.',
    },
    displayAmounts: null,
  });

  assert.equal(viewNeg.calculatedBalanceBase, '-9007199254740993.12');
  assert.equal(viewNeg.currentMonthExpensesBase, '0.00');
  assert.equal(viewNeg.displayResolution.status, 'UNAVAILABLE');
  assert.equal(viewNeg.displayAmounts, null);

  const negFormatted = formatMoney(viewNeg.calculatedBalanceBase, viewNeg.baseCurrency);
  assert.ok(negFormatted.startsWith('-'));
  assert.ok(negFormatted.includes('90,07,19,92,54,74,0993') || negFormatted.includes('9,00,71,99,25,47,40,993.12') || negFormatted.includes('.12'));

  // Zero-value business
  const viewZero = mapDashboardSummaryDtoToView({
    ownerName: 'Zero Owner',
    businessName: 'Fresh Ledger',
    businessType: 'Services',
    baseCurrency: 'USD',
    openingBalanceBase: '0.00',
    openingBalanceAsOfDate: '2026-12-10',
    calculatedBalanceBase: '0.00',
    currentMonthExpensesBase: '0.00',
    currentMonthLabel: 'December 2026',
    displayResolution: {
      status: 'MATCHED',
      requestedCurrency: 'USD',
      effectiveCurrency: 'USD',
      conversionApplied: false,
      rate: null,
      source: null,
      timestamp: null,
      unavailabilityReason: null,
    },
    displayAmounts: null,
  });
  assert.equal(formatMoney(viewZero.calculatedBalanceBase, viewZero.baseCurrency), '$0.00');

  // Error mapping: network failure is retryable and never fabricates mock data
  const netErr = mapDashboardApiError(
    new ApiError({ kind: 'NETWORK_ERROR', errorCode: 'NETWORK_ERROR', message: 'Offline' })
  );
  assert.equal(netErr.isRetryable, true);
  assert.match(netErr.message, /Could not reach the ExFlow server/i);

  const unsupportedErr = mapDashboardApiError(
    new ApiError({
      kind: 'HTTP_ERROR',
      status: 400,
      errorCode: 'UNSUPPORTED_DISPLAY_CURRENCY',
      message: 'Bad currency',
    })
  );
  assert.equal(unsupportedErr.isRetryable, false);
  assert.match(unsupportedErr.message, /not supported/i);

  const notOnboardedErr = mapDashboardApiError(
    new ApiError({
      kind: 'HTTP_ERROR',
      status: 412,
      errorCode: 'BUSINESS_NOT_ONBOARDED',
      message: 'Not onboarded',
    })
  );
  assert.equal(notOnboardedErr.isRetryable, false);
  assert.match(notOnboardedErr.message, /onboarding/i);
});

test('Stage 7A Settings endpoints, BusinessConfigurationView mapping, and security error mapping work cleanly', () => {
  assert.equal(API_ENDPOINTS.owner.password, '/api/v1/owner/password');
  assert.equal(API_ENDPOINTS.business.profile, '/api/v1/business/profile');
  assert.equal(resolveRouteFromPathname('/settings'), 'settings');
  assert.equal(isWorkspaceAppRoute('settings'), true);

  const view = mapBusinessConfigDtoToView({
    businessId: 42,
    businessName: 'Mehta Wholesale Traders',
    businessType: 'Wholesale & Distribution',
    location: 'Jaipur, India',
    baseCurrency: 'INR',
    displayCurrency: 'USD',
    openingBalance: {
      amount: '-50000.00',
      currency: 'INR',
      asOfDate: '2026-12-01',
    },
    onboardedAt: '2026-12-01T08:00:00Z',
  });
  assert.equal(view.businessId, 42);
  assert.equal(view.baseCurrency, 'INR');
  assert.equal(view.displayCurrency, 'USD');
  assert.equal(view.openingBalanceAmount, '-50000.00');
  assert.equal(view.openingBalanceAsOfDate, '2026-12-01');

  const wrongCurrent = mapSettingsApiError(
    new ApiError({
      kind: 'HTTP_ERROR',
      status: 400,
      errorCode: 'INVALID_CURRENT_PASSWORD',
      message: 'Current password is incorrect.',
      fieldErrors: [],
    })
  );
  assert.equal(wrongCurrent.fieldErrors.currentPassword, 'Current password is incorrect.');
  assert.equal(wrongCurrent.isRetryable, false);

  const mismatchErr = mapSettingsApiError(
    new ApiError({
      kind: 'HTTP_ERROR',
      status: 400,
      errorCode: 'PASSWORD_CONFIRMATION_MISMATCH',
      message: 'Mismatch',
      fieldErrors: [],
    })
  );
  assert.equal(mismatchErr.fieldErrors.confirmPassword, 'Passwords do not match.');
});

test('Stage 7B Expense Analytics endpoints, precision-safe BigDecimal JSON parsing, adapters, and Option 3 mapping work cleanly', () => {
  assert.equal(API_ENDPOINTS.analytics.overview, '/api/v1/analytics/overview');
  assert.equal(API_ENDPOINTS.analytics.trends, '/api/v1/analytics/trends');
  assert.equal(API_ENDPOINTS.analytics.categories, '/api/v1/analytics/categories');
  assert.equal(resolveRouteFromPathname('/analytics'), 'analytics');
  assert.equal(isWorkspaceAppRoute('analytics'), true);

  // Verify precision preservation for massive BigDecimal values over JSON
  const parsedOverview = parsePrecisionSafeJson(`{
    "appliedRange": "all_time",
    "appliedStartDate": null,
    "appliedEndDate": null,
    "effectiveQualifyingStartDate": "2024-07-01",
    "effectiveQualifyingEndDate": "2026-12-17",
    "openingBalanceAsOfDate": "2024-06-30",
    "todayUtc": "2026-12-17",
    "baseCurrency": "INR",
    "displayResolution": {
      "status": "UNAVAILABLE",
      "requestedCurrency": "USD",
      "effectiveCurrency": "INR",
      "conversionApplied": false,
      "rate": null,
      "source": null,
      "timestamp": null,
      "unavailabilityReason": "Display conversion unavailable."
    },
    "qualifyingTransactionCount": 14,
    "excludedHistoricalCount": 2,
    "totalIncomeBase": 9007199254740993.25,
    "totalExpensesBase": 120000.50,
    "netCashMovementBase": 9007199254620992.75,
    "averageMonthlyExpensesBase": 4000.02,
    "applicableReportingMonths": 30,
    "averageMonthlyExpensesNote": "Divided across 30 calendar months",
    "displayAmounts": null,
    "spendingComparison": {
      "applicable": false,
      "currentPeriodStart": "2024-07-01",
      "currentPeriodEnd": "2026-12-17",
      "currentPeriodExpensesBase": 120000.50,
      "previousPeriodStart": null,
      "previousPeriodEnd": null,
      "previousPeriodExpensesBase": 0.00,
      "absoluteChangeBase": null,
      "percentageChange": null,
      "baselineStatus": "UNBOUNDED_RANGE",
      "comparisonLabel": "Period-over-period comparison is not applicable for All Time.",
      "displayAmounts": null
    }
  }`);

  const overviewView = mapAnalyticsOverviewDto(parsedOverview);
  assert.equal(overviewView.totalIncomeBase, '9007199254740993.25');
  assert.equal(overviewView.netCashMovementBase, '9007199254620992.75');
  assert.equal(overviewView.displayResolution.status, 'UNAVAILABLE');
  assert.equal(overviewView.displayAmounts, null);

  const trendsView = mapAnalyticsTrendsDto({
    appliedRange: 'last_90_days',
    appliedStartDate: '2026-09-19',
    appliedEndDate: '2026-12-17',
    effectiveQualifyingStartDate: '2026-09-19',
    effectiveQualifyingEndDate: '2026-12-17',
    openingBalanceAsOfDate: '2024-06-30',
    baseCurrency: 'INR',
    displayResolution: parsedOverview.displayResolution,
    requestedGroupBy: 'auto',
    comparisonGranularity: 'MONTH',
    comparisonSeries: [],
    monthlyTrends: [
      {
        monthKey: '2026-10',
        label: 'Oct 2026',
        year: 2026,
        month: 10,
        incomeBase: '50000.00',
        expenseBase: '0.00',
        netMovementBase: '50000.00',
        transactionCount: 1,
        displayAmounts: null,
      },
    ],
  });
  assert.equal(trendsView.comparisonGranularity, 'MONTH');
  assert.equal(trendsView.monthlyTrends[0].expenseBase, '0.00');

  const categoriesView = mapAnalyticsCategoriesDto({
    appliedRange: 'this_month',
    appliedStartDate: '2026-12-01',
    appliedEndDate: '2026-12-17',
    effectiveQualifyingStartDate: '2026-12-01',
    effectiveQualifyingEndDate: '2026-12-17',
    openingBalanceAsOfDate: '2024-06-30',
    baseCurrency: 'INR',
    displayResolution: parsedOverview.displayResolution,
    totalQualifyingExpensesBase: '0.00',
    displayTotalQualifyingExpenses: null,
    totalExpenseTransactionCount: 0,
    categoriesWithSpendingCount: 0,
    breakdown: [],
    highestSpendingCategories: [],
  });
  assert.equal(categoriesView.breakdown.length, 0);
  assert.equal(findMaxPositiveDecimalString(['120.50', '8450.25', '2000.00'], 2), '8450.25');
  assert.equal(computeDecimalVisualRatio('4225.00', '8450.00', 2), 0.5);

  const rangeErr = mapAnalyticsApiError(
    new ApiError({
      kind: 'HTTP_ERROR',
      status: 400,
      errorCode: 'INVALID_DATE_RANGE',
      message: 'Bad range',
    })
  );
  assert.equal(rangeErr.isRetryable, false);
  assert.match(rangeErr.message, /start and end dates/i);

  const groupErr = mapAnalyticsApiError(
    new ApiError({
      kind: 'HTTP_ERROR',
      status: 400,
      errorCode: 'INVALID_GROUP_BY',
      message: 'Too many days',
    })
  );
  assert.match(groupErr.message, /366 days/i);
});

test('Stage 7C Obligation endpoints, BigDecimal JSON precision, reversal analytics signed reconciliation, and adapters work cleanly', () => {
  assert.equal(API_ENDPOINTS.receivables.root, '/api/v1/receivables');
  assert.equal(API_ENDPOINTS.payables.payments(15), '/api/v1/payables/15/payments');
  assert.equal(API_ENDPOINTS.receivables.reversePayment(15, 7), '/api/v1/receivables/15/payments/7/reverse');
  assert.equal(resolveRouteFromPathname('/receivables-payables'), 'receivables-payables');
  assert.equal(isWorkspaceAppRoute('receivables-payables'), true);

  // Verify precision preservation for massive obligation DECIMAL(19,4) fields
  const parsedDetail = parsePrecisionSafeJson(`{
    "id": 21,
    "obligationType": "RECEIVABLE",
    "counterpartyName": "Bharat Retail",
    "description": "Large Credit Order",
    "referenceNumber": "INV-900",
    "notes": null,
    "originalAmount": 9007199254740993.25,
    "settledAmount": 1000000000000000.00,
    "outstandingAmount": 8007199254740993.25,
    "currency": "INR",
    "issueDate": "2026-12-01",
    "dueDate": "2026-12-10",
    "status": "PARTIALLY_PAID",
    "overdue": true,
    "canEdit": true,
    "canRecordPayment": true,
    "canCancel": false,
    "cancelledAt": null,
    "cancellationReason": null,
    "createdAt": "2026-12-01T08:00:00Z",
    "updatedAt": "2026-12-12T08:00:00Z",
    "payments": [
      {
        "id": 55,
        "obligationId": 21,
        "obligationType": "RECEIVABLE",
        "entryType": "SETTLEMENT",
        "transactionType": "INCOME",
        "reversedPaymentId": null,
        "paymentAmount": 1000000000000000.00,
        "paymentCurrency": "INR",
        "paymentDate": "2026-12-12",
        "exchangeRateToBase": 1.00000000,
        "exchangeRateSource": "BASE_CURRENCY",
        "exchangeRateCapturedAt": "2026-12-12T08:00:00Z",
        "amountBase": 1000000000000000.00,
        "baseCurrency": "INR",
        "categoryId": 1,
        "categoryName": "Sales Revenue",
        "reference": "UTR-55",
        "notes": null,
        "reversed": false,
        "reversedAt": null,
        "reversalReason": null,
        "historicalBeforeOpeningBalance": false,
        "countsTowardBalance": true,
        "linkedTransactionId": 302,
        "displayResolution": {
          "status": "MATCHED",
          "requestedCurrency": "INR",
          "effectiveCurrency": "INR",
          "conversionApplied": false,
          "rate": null,
          "source": null,
          "timestamp": null,
          "unavailabilityReason": null
        },
        "displayAmount": null,
        "createdAt": "2026-12-12T08:00:00Z"
      }
    ]
  }`);

  const detailView = mapDetailDtoToView(parsedDetail);
  assert.equal(detailView.originalAmount, '9007199254740993.25');
  assert.equal(detailView.outstandingAmount, '8007199254740993.25');
  assert.equal(detailView.overdue, true);
  assert.equal(detailView.payments[0].linkedTransactionId, '302');

  const queryParams = mapObligationFilterToParams(
    {
      search: '  Metro ',
      status: 'PARTIALLY_PAID',
      overdueOnly: true,
      range: 'last_30_days',
      startDate: '',
      endDate: '',
      sort: 'dueDate',
      dir: 'asc',
      page: 1,
      size: 20,
    },
    'INR'
  );
  assert.equal(queryParams.search, 'Metro');
  assert.equal(queryParams.overdueOnly, true);

  const pageView = mapPageDtoToView({
    items: [],
    totalFilteredCount: 0,
    totalWorkspaceCount: 0,
    page: 1,
    size: 20,
    totalPages: 0,
    summary: {
      obligationType: 'PAYABLE',
      baseCurrency: 'INR',
      displayResolution: parsedDetail.payments[0].displayResolution,
      totalOriginalBaseCurrencyOnly: '30000.00',
      totalSettledBaseCurrencyOnly: '10000.00',
      totalOutstandingBaseCurrencyOnly: '20000.00',
      overdueOutstandingBaseCurrencyOnly: '5000.00',
      totalCount: 2,
      openCount: 1,
      overdueCount: 1,
      currencyBreakdowns: [],
    },
  });
  assert.equal(pageView.summary.totalOutstandingBase, '20000.00');

  const mappedErr = mapObligationApiError(
    new ApiError({
      kind: 'HTTP_ERROR',
      status: 400,
      errorCode: 'PAYMENT_EXCEEDS_OUTSTANDING',
      message: 'Exceeds balance',
      fieldErrors: [{ field: 'paymentAmount', message: 'Exceeds remaining balance.' }],
    })
  );
  assert.equal(mappedErr.fieldErrors.paymentAmount, 'Exceeds remaining balance.');

  // Negative cross-period analytics category & signed trend preservation test
  const negativeOverview = mapAnalyticsOverviewDto(
    parsePrecisionSafeJson(`{
      "appliedRange": "this_month",
      "appliedStartDate": "2026-12-01",
      "appliedEndDate": "2026-12-18",
      "effectiveQualifyingStartDate": "2026-12-01",
      "effectiveQualifyingEndDate": "2026-12-18",
      "openingBalanceAsOfDate": "2026-09-01",
      "todayUtc": "2026-12-18",
      "baseCurrency": "INR",
      "displayResolution": {
        "status": "MATCHED",
        "requestedCurrency": "INR",
        "effectiveCurrency": "INR",
        "conversionApplied": false,
        "rate": null,
        "source": null,
        "timestamp": null,
        "unavailabilityReason": null
      },
      "qualifyingTransactionCount": 2,
      "excludedHistoricalCount": 0,
      "totalIncomeBase": -4000.00,
      "totalExpensesBase": -10000.00,
      "netCashMovementBase": 6000.00,
      "averageMonthlyExpensesBase": -10000.00,
      "applicableReportingMonths": 1,
      "averageMonthlyExpensesNote": "Divided across 1 calendar month",
      "displayAmounts": null,
      "spendingComparison": {
        "applicable": true,
        "currentPeriodStart": "2026-12-01",
        "currentPeriodEnd": "2026-12-18",
        "currentPeriodExpensesBase": -10000.00,
        "previousPeriodStart": "2026-11-13",
        "previousPeriodEnd": "2026-11-30",
        "previousPeriodExpensesBase": -2000.00,
        "absoluteChangeBase": -8000.00,
        "percentageChange": null,
        "baselineStatus": "NO_PREVIOUS_BASELINE",
        "comparisonLabel": "No positive previous-period baseline",
        "displayAmounts": null
      }
    }`)
  );
  assert.equal(negativeOverview.totalIncomeBase, '-4000.00');
  assert.equal(negativeOverview.totalExpensesBase, '-10000.00');
  assert.equal(negativeOverview.netCashMovementBase, '6000.00');
  assert.equal(negativeOverview.spendingComparison.percentageChange, null);

  const negativeCategories = mapAnalyticsCategoriesDto(
    parsePrecisionSafeJson(`{
      "appliedRange": "this_month",
      "appliedStartDate": "2026-12-01",
      "appliedEndDate": "2026-12-18",
      "effectiveQualifyingStartDate": "2026-12-01",
      "effectiveQualifyingEndDate": "2026-12-18",
      "openingBalanceAsOfDate": "2026-09-01",
      "baseCurrency": "INR",
      "displayResolution": ${JSON.stringify(parsedDetail.payments[0].displayResolution)},
      "totalQualifyingExpensesBase": 5000.00,
      "displayTotalQualifyingExpenses": null,
      "totalExpenseTransactionCount": 2,
      "categoriesWithSpendingCount": 2,
      "breakdown": [
        {
          "rank": 1,
          "categoryId": 5,
          "categoryName": "Rent & Utilities",
          "systemDefault": true,
          "totalAmountBase": 15000.00,
          "displayAmount": null,
          "transactionCount": 1,
          "percentageShare": null
        },
        {
          "rank": 2,
          "categoryId": 4,
          "categoryName": "Inventory & Supplies",
          "systemDefault": true,
          "totalAmountBase": -10000.00,
          "displayAmount": null,
          "transactionCount": 1,
          "percentageShare": null
        }
      ],
      "highestSpendingCategories": [
        {
          "rank": 1,
          "categoryId": 5,
          "categoryName": "Rent & Utilities",
          "systemDefault": true,
          "totalAmountBase": 15000.00,
          "displayAmount": null,
          "transactionCount": 1,
          "percentageShare": null
        }
      ]
    }`)
  );
  assert.equal(negativeCategories.breakdown[1].totalAmountBase, '-10000.00');
  assert.equal(negativeCategories.breakdown[1].percentageShare, null);
  assert.equal(negativeCategories.highestSpendingCategories.length, 1);
});
