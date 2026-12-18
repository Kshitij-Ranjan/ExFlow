import { useEffect, useMemo, useState } from 'react';
import type { BusinessOwnerProfile, CurrencyCode } from './types/dashboard';
import type { PaymentObligationLink } from './types/transactions';
import { authTokenStore } from './services/authTokenStore';
import { useAuth } from './hooks/useAuth';
import { useTheme } from './hooks/useTheme';
import {
  isPublicAppRoute,
  isWorkspaceAppRoute,
  useAppRoute,
} from './hooks/useAppRoute';
import { AuthShellLayout } from './components/AuthShellLayout';
import { AlertCircleIcon } from './components/Icons';
import { DashboardLayout } from './layouts/DashboardLayout';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { TransactionsPage } from './pages/transactions/TransactionsPage';
import { ExpenseAnalyticsPage } from './pages/analytics/ExpenseAnalyticsPage';
import { ReceivablesPayablesPage } from './pages/receivables-payables/ReceivablesPayablesPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { HomePage } from './pages/home/HomePage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { OnboardingPage } from './pages/onboarding/OnboardingPage';
import { ModulePlaceholderPage } from './components/ModulePlaceholderPage';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { NotFoundPage } from './components/NotFoundPage';

export function App() {
  const { theme, setTheme, toggleTheme } = useTheme();
  const { activeRoute, pathname, navigate } = useAppRoute();
  const {
    owner,
    status,
    isAuthenticated,
    authError,
    restoreSession,
    logout,
  } = useAuth();

  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>('INR');
  const [pendingObligationLink, setPendingObligationLink] = useState<PaymentObligationLink | null>(
    null
  );

  // Sync topbar display currency preference when authenticated owner's business resolves
  useEffect(() => {
    if (owner?.business?.displayCurrency) {
      setDisplayCurrency(owner.business.displayCurrency);
    }
  }, [owner?.business?.displayCurrency]);

  const isRetryableRestoreFailure =
    !isAuthenticated &&
    status === 'unauthenticated' &&
    authError !== null &&
    authError.isRetryable &&
    authTokenStore.hasSession();

  // Route guard synchronizing URL pathname with Auth & Onboarding state without redirect loops
  useEffect(() => {
    if (status === 'restoring' || isRetryableRestoreFailure) {
      return;
    }

    if (status === 'expired') {
      if (activeRoute !== 'login' && activeRoute !== 'register') {
        navigate('login', { replace: true });
      }
      return;
    }

    if (!isAuthenticated || !owner) {
      if (!isPublicAppRoute(activeRoute) && activeRoute !== null) {
        navigate('login', { replace: true });
      }
      return;
    }

    if (!owner.onboarded) {
      if (activeRoute !== 'onboarding') {
        navigate('onboarding', { replace: true });
      }
      return;
    }

    if (
      activeRoute === 'home' ||
      activeRoute === 'login' ||
      activeRoute === 'register' ||
      activeRoute === 'onboarding'
    ) {
      navigate('dashboard', { replace: true });
    }
  }, [
    activeRoute,
    isAuthenticated,
    isRetryableRestoreFailure,
    navigate,
    owner,
    status,
  ]);

  const workspaceOwnerProfile = useMemo<BusinessOwnerProfile>(() => {
    if (!owner?.business) {
      return {
        ownerName: owner?.fullName ?? '',
        email: owner?.email ?? '',
        businessName: '',
        businessType: '',
        location: '',
        baseCurrency: 'INR',
      };
    }
    return {
      ownerName: owner.fullName,
      email: owner.email,
      businessName: owner.business.businessName,
      businessType: owner.business.businessType,
      location: owner.business.location,
      baseCurrency: owner.business.baseCurrency,
    };
  }, [owner]);

  const handleLogout = () => {
    logout();
    navigate('home');
  };

  // 1. Initial session restoration loading screen (prevents protected flash & preserves target URL)
  if (status === 'restoring') {
    return (
      <AuthShellLayout theme={theme} onToggleTheme={toggleTheme}>
        <section
          role="status"
          data-testid="session-restoring-view"
          className="glass-primary p-7 sm:p-9 text-center space-y-3"
        >
          <p
            className="text-xs font-semibold uppercase tracking-[0.09em]"
            style={{ color: 'var(--accent-positive)' }}
          >
            Verifying Session
          </p>
          <h1
            className="text-xl font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Restoring your ExFlow workspace...
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Confirming your authenticated session with the server.
          </p>
        </section>
      </AuthShellLayout>
    );
  }

  // 2. Recoverable restoration failure (transient network/server issue preserves valid stored JWT for retry)
  if (isRetryableRestoreFailure) {
    return (
      <AuthShellLayout
        theme={theme}
        onToggleTheme={toggleTheme}
        onLogout={handleLogout}
      >
        <section
          role="alert"
          data-testid="session-restore-error-view"
          className="glass-primary p-7 sm:p-9 space-y-5"
        >
          <div className="flex items-start gap-3">
            <AlertCircleIcon
              className="h-5 w-5 shrink-0 mt-0.5"
              style={{ color: 'var(--expense-fg)' }}
            />
            <div className="space-y-1.5">
              <h1
                className="text-lg font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Unable to reach ExFlow right now
              </h1>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {authError.message}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void restoreSession()}
              data-testid="session-retry-btn"
              className="glass-cta px-4 py-2 text-sm font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={handleLogout}
              data-testid="session-signout-btn"
              className="glass-control px-4 py-2 text-sm font-medium cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              Sign Out
            </button>
          </div>
        </section>
      </AuthShellLayout>
    );
  }

  // 3. Public & Unauthenticated routes (zero protected UI rendered)
  if (!isAuthenticated || !owner) {
    if (activeRoute === 'login') {
      return (
        <RouteErrorBoundary resetKey={pathname} onReturnToDashboard={() => navigate('home')}>
          <LoginPage
            theme={theme}
            onToggleTheme={toggleTheme}
            onNavigateHome={() => navigate('home')}
            onNavigateRegister={() => navigate('register')}
            onAuthenticated={(onboarded) =>
              navigate(onboarded ? 'dashboard' : 'onboarding', { replace: true })
            }
          />
        </RouteErrorBoundary>
      );
    }

    if (activeRoute === 'register') {
      return (
        <RouteErrorBoundary resetKey={pathname} onReturnToDashboard={() => navigate('home')}>
          <RegisterPage
            theme={theme}
            onToggleTheme={toggleTheme}
            onNavigateHome={() => navigate('home')}
            onNavigateLogin={() => navigate('login')}
            onRegistrationComplete={() => navigate('onboarding', { replace: true })}
          />
        </RouteErrorBoundary>
      );
    }

    if (activeRoute === null) {
      return (
        <AuthShellLayout
          theme={theme}
          onToggleTheme={toggleTheme}
          onNavigateHome={() => navigate('home')}
        >
          <NotFoundPage
            pathname={pathname}
            onReturnToDashboard={() => navigate('home')}
            actionLabel="Return to Home"
          />
        </AuthShellLayout>
      );
    }

    return (
      <RouteErrorBoundary resetKey={pathname} onReturnToDashboard={() => navigate('home')}>
        <HomePage
          theme={theme}
          onToggleTheme={toggleTheme}
          onNavigateLogin={() => navigate('login')}
          onNavigateRegister={() => navigate('register')}
        />
      </RouteErrorBoundary>
    );
  }

  // 4. Authenticated owner with incomplete V1 business onboarding
  if (!owner.onboarded) {
    return (
      <RouteErrorBoundary resetKey={pathname} onReturnToDashboard={() => navigate('onboarding')}>
        <OnboardingPage
          theme={theme}
          onToggleTheme={toggleTheme}
          onOnboardingComplete={() => navigate('dashboard', { replace: true })}
          onLogout={handleLogout}
        />
      </RouteErrorBoundary>
    );
  }

  // 5. Authenticated & Onboarded Workspace Application
  const activeWorkspaceRoute = isWorkspaceAppRoute(activeRoute) ? activeRoute : null;

  const renderWorkspaceContent = () => {
    if (activeWorkspaceRoute === null) {
      return (
        <NotFoundPage
          pathname={pathname}
          onReturnToDashboard={() => navigate('dashboard')}
        />
      );
    }

    if (activeWorkspaceRoute === 'dashboard') {
      const workspaceKey = owner?.business ? `${owner.id}:${owner.business.id}` : 'anonymous';
      return (
        <DashboardPage
          key={workspaceKey}
          workspaceKey={workspaceKey}
          displayCurrency={displayCurrency}
          onNavigate={navigate}
        />
      );
    }

    if (activeWorkspaceRoute === 'transactions') {
      return (
        <TransactionsPage
          baseCurrency={workspaceOwnerProfile.baseCurrency}
          displayCurrency={displayCurrency}
          onNavigateToObligation={(link) => {
            setPendingObligationLink(link);
            navigate('receivables-payables');
          }}
        />
      );
    }

    if (activeWorkspaceRoute === 'analytics') {
      const workspaceKey = owner?.business ? `${owner.id}:${owner.business.id}` : `owner-${owner?.id ?? 'anon'}`;
      return (
        <ExpenseAnalyticsPage
          key={workspaceKey}
          workspaceKey={workspaceKey}
          baseCurrency={workspaceOwnerProfile.baseCurrency}
          displayCurrency={displayCurrency}
        />
      );
    }

    if (activeWorkspaceRoute === 'receivables-payables') {
      const workspaceKey = owner?.business ? `${owner.id}:${owner.business.id}` : `owner-${owner?.id ?? 'anon'}`;
      return (
        <ReceivablesPayablesPage
          key={workspaceKey}
          workspaceKey={workspaceKey}
          baseCurrency={workspaceOwnerProfile.baseCurrency}
          displayCurrency={displayCurrency}
          initialLink={pendingObligationLink}
          onConsumeInitialLink={() => setPendingObligationLink(null)}
          onNavigateToTransactions={() => navigate('transactions')}
        />
      );
    }

    if (activeWorkspaceRoute === 'settings') {
      const workspaceKey = owner?.business ? `${owner.id}:${owner.business.id}` : `owner-${owner?.id ?? 'anon'}`;
      return (
        <SettingsPage
          key={workspaceKey}
          theme={theme}
          onSetTheme={setTheme}
          onChangeDisplayCurrency={setDisplayCurrency}
          onLogout={handleLogout}
        />
      );
    }

    return (
      <ModulePlaceholderPage
        route={activeWorkspaceRoute}
        onReturnToDashboard={() => navigate('dashboard')}
      />
    );
  };

  return (
    <DashboardLayout
      activeRoute={activeWorkspaceRoute}
      onSelectRoute={navigate}
      displayCurrency={displayCurrency}
      onChangeCurrency={setDisplayCurrency}
      theme={theme}
      onToggleTheme={toggleTheme}
      owner={workspaceOwnerProfile}
      onLogout={handleLogout}
    >
      <RouteErrorBoundary
        resetKey={pathname}
        onReturnToDashboard={() => navigate('dashboard')}
      >
        {renderWorkspaceContent()}
      </RouteErrorBoundary>
    </DashboardLayout>
  );
}

export default App;
