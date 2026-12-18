import type { ReactNode } from 'react';
import type { ThemeMode } from '../types/dashboard';
import { BackgroundStage } from '../layouts/BackgroundStage';
import { ExFlowMark, LogoutIcon, MoonIcon, SunIcon } from './Icons';

interface AuthShellLayoutProps {
  readonly theme: ThemeMode;
  readonly onToggleTheme: () => void;
  readonly onNavigateHome?: () => void;
  readonly headerActions?: ReactNode;
  readonly onLogout?: () => void;
  readonly maxWidthClass?: string;
  readonly children: ReactNode;
}

/**
 * Shared floating liquid-glass shell for unauthenticated (Home, Login, Register),
 * session-restoration, and Business Onboarding pages.
 */
export function AuthShellLayout({
  theme,
  onToggleTheme,
  onNavigateHome,
  headerActions,
  onLogout,
  maxWidthClass = 'max-w-[540px]',
  children,
}: AuthShellLayoutProps) {
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <BackgroundStage theme={theme} />

      <div className="relative z-10 flex min-h-screen flex-col px-4 py-4 sm:px-6 lg:px-10 lg:py-6">
        <header className="glass-shell mx-auto flex h-16 w-full max-w-[1160px] items-center justify-between rounded-[22px] px-4 sm:px-6">
          {onNavigateHome ? (
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] rounded-lg cursor-pointer"
            >
              <ExFlowMark className="h-7 w-7" style={{ color: 'var(--brand-primary)' }} />
              <span
                className="text-base font-semibold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                ExFlow
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <ExFlowMark className="h-7 w-7" style={{ color: 'var(--brand-primary)' }} />
              <span
                className="text-base font-semibold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                ExFlow
              </span>
            </div>
          )}

          <div className="flex items-center gap-2 sm:gap-3">
            {headerActions}

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                data-testid="auth-shell-logout-btn"
                className="glass-control inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={{ color: 'var(--text-secondary)' }}
              >
                <LogoutIcon className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Dark mode' : 'Light mode'}
              className="theme-toggle-btn glass-control flex h-9 w-9 items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span className="inline-flex transition-transform duration-300 ease-in-out">
                {theme === 'light' ? <MoonIcon className="h-4 w-4" /> : <SunIcon className="h-4 w-4" />}
              </span>
            </button>
          </div>
        </header>

        <main className="mx-auto flex w-full flex-1 items-center justify-center py-8 sm:py-12">
          <div className={`w-full ${maxWidthClass}`}>{children}</div>
        </main>
      </div>
    </div>
  );
}
