import { useRef, useState, type FormEvent } from 'react';
import type { ThemeMode } from '../../types/dashboard';
import { AuthShellLayout } from '../../components/AuthShellLayout';
import { AlertCircleIcon, EyeIcon, EyeOffIcon } from '../../components/Icons';
import { useAuth } from '../../hooks/useAuth';
import { authService } from '../../services/authService';
import {
  isValidEmailFormat,
  mapApiErrorToFormState,
} from '../../utils/authFormErrors';

interface LoginPageProps {
  readonly theme: ThemeMode;
  readonly onToggleTheme: () => void;
  readonly onNavigateHome: () => void;
  readonly onNavigateRegister: () => void;
  readonly onAuthenticated: (onboarded: boolean) => void;
}

export function LoginPage({
  theme,
  onToggleTheme,
  onNavigateHome,
  onNavigateRegister,
  onAuthenticated,
}: LoginPageProps) {
  const { status, authError, clearAuthError, restoreSession, setSessionFromAuthResponse } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const sessionExpiredBanner =
    !formError && status === 'expired'
      ? authError?.message || 'Your session has expired. Please sign in again.'
      : null;

  const validateClientFields = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email is required.';
    } else if (!isValidEmailFormat(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) {
      return;
    }

    clearAuthError();
    setFormError(null);
    if (!validateClientFields()) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const authResponse = await authService.login({
        email: email.trim(),
        password,
      });
      // Token is stored in authTokenStore by authService.login;
      // verify owner state through the authenticated /owner/me endpoint (falling back cleanly to authResponse only after verified).
      const restoredOwner = await restoreSession();
      if (restoredOwner) {
        onAuthenticated(restoredOwner.onboarded);
        return;
      }
      // If restoreSession hit a transient network/server issue right after login, keep returned owner cleanly
      if (authResponse.owner) {
        setSessionFromAuthResponse(authResponse);
        onAuthenticated(authResponse.owner.onboarded);
      }
    } catch (err) {
      const mapped = mapApiErrorToFormState(
        err,
        'Unable to sign in right now. Please try again.'
      );
      setFieldErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--text-primary)',
  };

  const activeBanner = formError ?? sessionExpiredBanner;

  return (
    <AuthShellLayout
      theme={theme}
      onToggleTheme={onToggleTheme}
      onNavigateHome={onNavigateHome}
      headerActions={
        <button
          type="button"
          onClick={onNavigateRegister}
          className="glass-control px-3.5 py-1.5 text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
          style={{ color: 'var(--text-primary)' }}
        >
          Create Account
        </button>
      }
    >
      <section className="glass-primary p-6 sm:p-9 space-y-6" aria-labelledby="login-heading">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.09em]"
            style={{ color: 'var(--accent-positive)' }}
          >
            Account Access
          </p>
          <h1
            id="login-heading"
            className="mt-2 text-2xl sm:text-[28px] font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Sign in to ExFlow
          </h1>
          <p
            className="mt-1.5 text-sm leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            Access your business ledger, opening balance position, and transaction records.
          </p>
        </div>

        {activeBanner && (
          <div
            role="alert"
            data-testid="login-error-banner"
            className="rounded-[14px] border p-3.5 flex items-start gap-2.5 text-xs sm:text-sm"
            style={{
              backgroundColor: 'var(--expense-bg)',
              borderColor: 'rgba(150, 69, 60, 0.35)',
              color: 'var(--expense-fg)',
            }}
          >
            <AlertCircleIcon className="h-4 w-4 shrink-0 mt-0.5" />
            <p className="leading-snug">{activeBanner}</p>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFieldErrors((prev) => ({ ...prev, email: '' }));
              }}
              placeholder="aarav@mehtatraders.example"
              className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={inputStyle}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, password: '' }));
                }}
                placeholder="Enter your password"
                className="w-full rounded-[11px] border pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="login-submit-btn"
            className="glass-cta w-full py-2.5 text-sm font-medium text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            style={{ backgroundColor: 'var(--brand-cta)' }}
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p
          className="text-center text-xs"
          style={{ color: 'var(--text-secondary)' }}
        >
          New to ExFlow?{' '}
          <button
            type="button"
            onClick={onNavigateRegister}
            data-testid="login-goto-register-btn"
            className="font-semibold underline cursor-pointer"
            style={{ color: 'var(--brand-primary)' }}
          >
            Create an owner account
          </button>
        </p>
      </section>
    </AuthShellLayout>
  );
}
