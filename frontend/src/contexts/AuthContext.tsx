import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, isApiError } from '../services/apiErrors';
import type { AuthResponse, OwnerProfileResponse } from '../services/apiTypes';
import { authService } from '../services/authService';
import { authTokenStore } from '../services/authTokenStore';
import { httpClient } from '../services/httpClient';
import { ownerService } from '../services/ownerService';

export type AuthStatus =
  | 'unauthenticated'
  | 'restoring'
  | 'authenticated'
  | 'expired';

export interface AuthContextValue {
  readonly owner: OwnerProfileResponse | null;
  readonly status: AuthStatus;
  readonly isAuthenticated: boolean;
  readonly isLoading: boolean;
  readonly authError: ApiError | null;
  readonly setSessionFromAuthResponse: (authResponse: AuthResponse) => void;
  readonly updateOwnerProfile: (owner: OwnerProfileResponse) => void;
  readonly restoreSession: (signal?: AbortSignal) => Promise<OwnerProfileResponse | null>;
  readonly logout: () => void;
  readonly handleSessionExpired: (error?: ApiError) => void;
  readonly clearAuthError: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  readonly children: ReactNode;
}

/**
 * Centralized authentication state container using tab-scoped `sessionStorage`.
 * Restores verified sessions via `GET /api/v1/owner/me` with concurrency and stale-response guards,
 * preserving potentially valid tokens on transient network errors while clearing confirmed invalid sessions.
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const [owner, setOwner] = useState<OwnerProfileResponse | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() =>
    authTokenStore.getToken() ? 'restoring' : 'unauthenticated'
  );
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(authTokenStore.getToken())
  );
  const [authError, setAuthError] = useState<ApiError | null>(null);

  const authSeqRef = useRef(0);
  const statusRef = useRef(status);
  statusRef.current = status;

  const inFlightRestoreRef = useRef<{
    token: string;
    promise: Promise<OwnerProfileResponse | null>;
  } | null>(null);

  const handleSessionExpired = useCallback((error?: ApiError) => {
    authSeqRef.current += 1;
    inFlightRestoreRef.current = null;
    authTokenStore.clear();
    setOwner(null);
    setStatus('expired');
    setIsLoading(false);
    setAuthError(
      error ??
        new ApiError({
          kind: 'HTTP_ERROR',
          status: 401,
          errorCode: 'SESSION_EXPIRED',
          message: 'Your session has expired. Please sign in again.',
        })
    );
  }, []);

  useEffect(() => {
    httpClient.setUnauthorizedHandler((err) => {
      handleSessionExpired(err);
    });
    return () => {
      httpClient.setUnauthorizedHandler(undefined);
    };
  }, [handleSessionExpired]);

  const setSessionFromAuthResponse = useCallback((authResponse: AuthResponse) => {
    authSeqRef.current += 1;
    inFlightRestoreRef.current = null;
    authTokenStore.setToken(
      authResponse.accessToken,
      authResponse.expiresInSeconds
    );
    setOwner(authResponse.owner);
    setStatus('authenticated');
    setAuthError(null);
    setIsLoading(false);
  }, []);

  const updateOwnerProfile = useCallback((nextOwner: OwnerProfileResponse) => {
    setOwner(nextOwner);
  }, []);

  const restoreSession = useCallback(
    (signal?: AbortSignal): Promise<OwnerProfileResponse | null> => {
      const tokenState = authTokenStore.readTokenState();
      const token = tokenState === 'VALID' ? authTokenStore.getToken() : null;

      if (!token) {
        inFlightRestoreRef.current = null;
        setOwner(null);
        setIsLoading(false);
        setStatus('unauthenticated');
        if (tokenState !== 'EXPIRED') {
          setAuthError(null);
        }
        return Promise.resolve(null);
      }

      if (
        inFlightRestoreRef.current &&
        inFlightRestoreRef.current.token === token
      ) {
        return inFlightRestoreRef.current.promise;
      }

      const seq = ++authSeqRef.current;
      setStatus('restoring');
      setIsLoading(true);
      setAuthError(null);

      const promise = (async (): Promise<OwnerProfileResponse | null> => {
        try {
          const profile = await ownerService.getCurrentOwner(signal);
          if (seq !== authSeqRef.current) {
            return null;
          }
          setOwner(profile);
          setStatus('authenticated');
          setAuthError(null);
          return profile;
        } catch (err) {
          if (seq !== authSeqRef.current) {
            return null;
          }
          if (isApiError(err)) {
            if (err.kind === 'ABORTED') {
              return null;
            }
            if (err.isUnauthorized) {
              // Confirmed invalid/expired session: storage already cleared by handleSessionExpired
              handleSessionExpired(err);
              return null;
            }
            // Transient backend/network failure: preserve stored JWT for user retry,
            // never mark user silently authenticated.
            setOwner(null);
            setStatus('unauthenticated');
            setAuthError(err);
            return null;
          }
          setOwner(null);
          setStatus('unauthenticated');
          return null;
        } finally {
          if (inFlightRestoreRef.current?.token === token) {
            inFlightRestoreRef.current = null;
          }
          if (seq === authSeqRef.current) {
            setIsLoading(false);
          }
        }
      })();

      inFlightRestoreRef.current = { token, promise };
      return promise;
    },
    [handleSessionExpired]
  );

  // Restore persisted tab session once on AuthProvider mount if an unexpired JWT exists
  useEffect(() => {
    if (statusRef.current === 'authenticated') {
      return;
    }
    const controller = new AbortController();
    void restoreSession(controller.signal);
    return () => {
      controller.abort();
      inFlightRestoreRef.current = null;
    };
  }, [restoreSession]);

  const logout = useCallback(() => {
    authSeqRef.current += 1;
    inFlightRestoreRef.current = null;
    authService.clearSession();
    setOwner(null);
    setStatus('unauthenticated');
    setAuthError(null);
    setIsLoading(false);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      owner,
      status,
      isAuthenticated: status === 'authenticated' && owner !== null,
      isLoading,
      authError,
      setSessionFromAuthResponse,
      updateOwnerProfile,
      restoreSession,
      logout,
      handleSessionExpired,
      clearAuthError,
    }),
    [
      owner,
      status,
      isLoading,
      authError,
      setSessionFromAuthResponse,
      updateOwnerProfile,
      restoreSession,
      logout,
      handleSessionExpired,
      clearAuthError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
