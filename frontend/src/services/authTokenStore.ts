export const AUTH_TOKEN_STORAGE_KEY = 'exflow.auth.accessToken';
export const AUTH_EXPIRES_AT_STORAGE_KEY = 'exflow.auth.expiresAt';

export interface TokenSnapshot {
  readonly accessToken: string;
  readonly expiresAtEpochMs: number;
}

export type StoredTokenState = 'EMPTY' | 'VALID' | 'EXPIRED' | 'INVALID';

const JWT_SEGMENT_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

/**
 * Tab-scoped browser `sessionStorage` JWT store.
 *
 * Security note: Storing JWTs in `sessionStorage` preserves authentication across same-tab
 * page reloads without sharing across browser tabs, unlike `localStorage`. However, any
 * script executing on the origin can read `sessionStorage` (no HttpOnly XSS isolation).
 */
class SessionStorageAuthTokenStore {
  private readonly storageOverride?: Storage | null;
  private hasOverride: boolean;
  private expiredObserved = false;

  constructor(storage?: Storage | null, hasOverride = false) {
    this.storageOverride = storage;
    this.hasOverride = hasOverride;
  }

  setToken(accessToken: string, expiresInSeconds: number, nowEpochMs = Date.now()): void {
    const cleanToken = accessToken.trim();
    if (!cleanToken || !isStructurallyValidJwtPayload(cleanToken)) {
      this.clear();
      return;
    }

    const ttlMs =
      Number.isFinite(expiresInSeconds) && expiresInSeconds > 0
        ? expiresInSeconds * 1000
        : 0;
    const jwtExpMs = decodeJwtExpiryEpochMs(cleanToken);
    const computedExpiry =
      jwtExpMs !== null && ttlMs > 0
        ? Math.min(nowEpochMs + ttlMs, jwtExpMs)
        : jwtExpMs ?? (ttlMs > 0 ? nowEpochMs + ttlMs : null);

    if (computedExpiry === null || !Number.isFinite(computedExpiry) || computedExpiry <= nowEpochMs) {
      this.clear();
      if (computedExpiry !== null && computedExpiry <= nowEpochMs) {
        this.expiredObserved = true;
      }
      return;
    }

    this.expiredObserved = false;
    const storage = this.resolveStorage();
    if (!storage) {
      return;
    }
    try {
      storage.setItem(AUTH_TOKEN_STORAGE_KEY, cleanToken);
      storage.setItem(AUTH_EXPIRES_AT_STORAGE_KEY, String(Math.floor(computedExpiry)));
    } catch {
      // Clear partial state if storage quota or security policy rejects writes
      this.clear();
    }
  }

  getToken(nowEpochMs = Date.now()): string | null {
    const inspection = this.inspectStorage(nowEpochMs);
    if (inspection.state === 'VALID') {
      return inspection.snapshot.accessToken;
    }
    return null;
  }

  readTokenState(nowEpochMs = Date.now()): StoredTokenState {
    return this.inspectStorage(nowEpochMs).state;
  }

  isExpired(nowEpochMs = Date.now()): boolean {
    const state = this.inspectStorage(nowEpochMs).state;
    return state === 'EXPIRED' || (state === 'EMPTY' && this.expiredObserved);
  }

  hasSession(nowEpochMs = Date.now()): boolean {
    return this.inspectStorage(nowEpochMs).state === 'VALID';
  }

  clear(): void {
    this.expiredObserved = false;
    const storage = this.resolveStorage();
    if (!storage) {
      return;
    }
    try {
      storage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      storage.removeItem(AUTH_EXPIRES_AT_STORAGE_KEY);
    } catch {
      // Ignore storage access errors during cleanup
    }
  }

  private resolveStorage(): Storage | null {
    if (this.hasOverride) {
      return this.storageOverride ?? null;
    }
    try {
      if (typeof globalThis.window !== 'undefined' && globalThis.window.sessionStorage) {
        return globalThis.window.sessionStorage;
      }
    } catch {
      return null;
    }
    return null;
  }

  private inspectStorage(
    nowEpochMs: number
  ):
    | { state: 'VALID'; snapshot: TokenSnapshot }
    | { state: 'EMPTY' | 'EXPIRED' | 'INVALID' } {
    const storage = this.resolveStorage();
    if (!storage) {
      return { state: 'EMPTY' };
    }

    let rawToken: string | null = null;
    let rawExpiresAt: string | null = null;
    try {
      rawToken = storage.getItem(AUTH_TOKEN_STORAGE_KEY);
      rawExpiresAt = storage.getItem(AUTH_EXPIRES_AT_STORAGE_KEY);
    } catch {
      return { state: 'EMPTY' };
    }

    if (rawToken === null && rawExpiresAt === null) {
      return { state: 'EMPTY' };
    }

    const token = rawToken?.trim() ?? '';
    if (!token || !isStructurallyValidJwtPayload(token)) {
      this.clear();
      return { state: 'INVALID' };
    }

    const jwtExpMs = decodeJwtExpiryEpochMs(token);
    let storedExpiry: number | null = null;
    if (rawExpiresAt !== null) {
      const parsed = Number(rawExpiresAt);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        this.clear();
        return { state: 'INVALID' };
      }
      storedExpiry = parsed;
    }

    const effectiveExpiry =
      storedExpiry !== null && jwtExpMs !== null
        ? Math.min(storedExpiry, jwtExpMs)
        : storedExpiry ?? jwtExpMs;

    if (effectiveExpiry === null || !Number.isFinite(effectiveExpiry) || effectiveExpiry <= 0) {
      this.clear();
      return { state: 'INVALID' };
    }

    if (effectiveExpiry <= nowEpochMs) {
      this.clear();
      this.expiredObserved = true;
      return { state: 'EXPIRED' };
    }

    return {
      state: 'VALID',
      snapshot: {
        accessToken: token,
        expiresAtEpochMs: effectiveExpiry,
      },
    };
  }
}

export const authTokenStore = new SessionStorageAuthTokenStore();

export function createSessionAuthTokenStore(storage: Storage | null): SessionStorageAuthTokenStore {
  return new SessionStorageAuthTokenStore(storage, true);
}

function isStructurallyValidJwtPayload(token: string): boolean {
  if (!JWT_SEGMENT_PATTERN.test(token)) {
    return false;
  }
  return parseJwtClaimsObject(token) !== null;
}

function decodeJwtExpiryEpochMs(token: string): number | null {
  const claims = parseJwtClaimsObject(token);
  if (!claims) {
    return null;
  }
  const exp = claims.exp;
  if (typeof exp === 'number' && Number.isFinite(exp) && exp > 0) {
    return exp * 1000;
  }
  return null;
}

function parseJwtClaimsObject(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const json = decodeBase64Utf8(padded);
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function decodeBase64Utf8(base64: string): string {
  if (typeof globalThis.atob === 'function') {
    const binary = globalThis.atob(base64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  throw new Error('Base64 decoder unavailable');
}
