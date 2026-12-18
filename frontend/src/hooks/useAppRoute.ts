import { useCallback, useEffect, useState } from 'react';
import type { NavigationRoute } from '../types/dashboard';

export type PublicRoute = 'home' | 'login' | 'register';
export type OnboardingRoute = 'onboarding';
export type AppRoute = PublicRoute | OnboardingRoute | NavigationRoute;

const ROUTE_TO_PATH: Record<AppRoute, string> = {
  home: '/',
  login: '/login',
  register: '/register',
  onboarding: '/onboarding',
  dashboard: '/dashboard',
  transactions: '/transactions',
  analytics: '/analytics',
  'receivables-payables': '/receivables-payables',
  settings: '/settings',
};

const PATH_TO_ROUTE: Record<string, AppRoute> = {
  '/': 'home',
  '/login': 'login',
  '/register': 'register',
  '/onboarding': 'onboarding',
  '/dashboard': 'dashboard',
  '/transactions': 'transactions',
  '/analytics': 'analytics',
  '/receivables-payables': 'receivables-payables',
  '/settings': 'settings',
};

function normalizePathname(rawPathname: string): string {
  const trimmed = rawPathname.trim();
  if (!trimmed || trimmed === '/') {
    return '/';
  }
  const withoutTrailing = trimmed.replace(/\/+$/, '');
  return withoutTrailing || '/';
}

export function resolveRouteFromPathname(pathname: string): AppRoute | null {
  const normalized = normalizePathname(pathname);
  return PATH_TO_ROUTE[normalized] ?? null;
}

export function getPathForRoute(route: AppRoute): string {
  return ROUTE_TO_PATH[route];
}

export function isPublicAppRoute(route: AppRoute | null): route is PublicRoute {
  return route === 'home' || route === 'login' || route === 'register';
}

export function isWorkspaceAppRoute(route: AppRoute | null): route is NavigationRoute {
  return (
    route === 'dashboard' ||
    route === 'transactions' ||
    route === 'analytics' ||
    route === 'receivables-payables' ||
    route === 'settings'
  );
}

export interface NavigateOptions {
  readonly replace?: boolean;
}

export interface UseAppRouteResult {
  activeRoute: AppRoute | null;
  pathname: string;
  navigate: (route: AppRoute, options?: NavigateOptions) => void;
}

/**
 * Synchronizes active application route with window.location.pathname
 * via the History API without external routing dependencies.
 */
export function useAppRoute(): UseAppRouteResult {
  const [pathname, setPathname] = useState<string>(() => {
    if (typeof window === 'undefined') {
      return '/';
    }
    return normalizePathname(window.location.pathname);
  });

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizePathname(window.location.pathname));
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const navigate = useCallback((targetRoute: AppRoute, options?: NavigateOptions) => {
    const targetPath = getPathForRoute(targetRoute);
    const currentNormalized = normalizePathname(window.location.pathname);

    if (currentNormalized !== targetPath || window.location.search.length > 0) {
      if (options?.replace) {
        window.history.replaceState(null, '', targetPath);
      } else {
        window.history.pushState(null, '', targetPath);
      }
    }

    setPathname(targetPath);
  }, []);

  const activeRoute = resolveRouteFromPathname(pathname);

  return {
    activeRoute,
    pathname,
    navigate,
  };
}
