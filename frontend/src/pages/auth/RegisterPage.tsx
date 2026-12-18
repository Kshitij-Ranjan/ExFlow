import { useRef, useState, type FormEvent } from 'react';
import type { ThemeMode } from '../../types/dashboard';
import { AuthShellLayout } from '../../components/AuthShellLayout';
import { AlertCircleIcon, EyeIcon, EyeOffIcon } from '../../components/Icons';
import { useAuth } from '../../hooks/useAuth';
import { isApiError } from '../../services/apiErrors';
import { authService } from '../../services/authService';
import {
  isValidEmailFormat,
  mapApiErrorToFormState,
} from '../../utils/authFormErrors';

interface RegisterPageProps {
  readonly theme: ThemeMode;
  readonly onToggleTheme: () => void;
  readonly onNavigateHome: () => void;
  readonly onNavigateLogin: () => void;
  readonly onRegistrationComplete: () => void;
}

export function RegisterPage({
  theme,
  onToggleTheme,
  onNavigateHome,
  onNavigateLogin,
  onRegistrationComplete,
}: RegisterPageProps) {
  const { setSessionFromAuthResponse } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [emailAlreadyExists, setEmailAlreadyExists] = useState(false);

  const validateClientFields = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      errors.fullName = 'Full name is required.';
    } else if (trimmedName.length > 120) {
      errors.fullName = 'Full name must be at most 120 characters.';
    }

    if (!trimmedEmail) {
      errors.email = 'Email is required.';
    } else if (!isValidEmailFormat(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    } else if (trimmedEmail.length > 190) {
      errors.email = 'Email must be at most 190 characters.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8 || password.length > 100) {
      errors.password = 'Password must be between 8 and 100 characters.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) {
      return;
    }

    setFormError(null);
    setEmailAlreadyExists(false);
    if (!validateClientFields()) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const authResponse = await authService.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      setSessionFromAuthResponse(authResponse);
      onRegistrationComplete();
    } catch (err) {
      const mapped = mapApiErrorToFormState(
        err,
        'Unable to create your account. Please verify your details.'
      );
      setFieldErrors(mapped.fieldErrors);
      setFormError(mapped.formError);
      setEmailAlreadyExists(
        isApiError(err) && err.errorCode === 'EMAIL_ALREADY_EXISTS'
      );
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

  return (
    <AuthShellLayout
      theme={theme}
      onToggleTheme={onToggleTheme}
      onNavigateHome={onNavigateHome}
      headerActions={
        <button
          type="button"
          onClick={onNavigateLogin}
          className="glass-control px-3.5 py-1.5 text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
          style={{ color: 'var(--text-primary)' }}
        >
          Sign In
        </button>
      }
    >
      <section className="glass-primary p-6 sm:p-9 space-y-6" aria-labelledby="register-heading">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.09em]"
            style={{ color: 'var(--accent-positive)' }}
          >
            Step 1 of 2 · Owner Account
          </p>
          <h1
            id="register-heading"
            className="mt-2 text-2xl sm:text-[28px] font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Create your ExFlow account
          </h1>
          <p
            className="mt-1.5 text-sm leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            Register as the business owner, then configure your business workspace and opening balance.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            data-testid="register-error-banner"
            className="rounded-[14px] border p-3.5 text-xs sm:text-sm space-y-2"
            style={{
              backgroundColor: 'var(--expense-bg)',
              borderColor: 'rgba(150, 69, 60, 0.35)',
              color: 'var(--expense-fg)',
            }}
          >
            <div className="flex items-start gap-2.5">
              <AlertCircleIcon className="h-4 w-4 shrink-0 mt-0.5" />
              <p className="leading-snug">{formError}</p>
            </div>
            {emailAlreadyExists && (
              <button
                type="button"
                onClick={onNavigateLogin}
                className="ml-6 underline text-xs font-semibold cursor-pointer"
                style={{ color: 'var(--brand-primary)' }}
              >
                Go to Sign In
              </button>
            )}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="register-full-name"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              Owner full name
            </label>
            <input
              id="register-full-name"
              type="text"
              autoComplete="name"
              maxLength={120}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setFieldErrors((prev) => ({ ...prev, fullName: '' }));
              }}
              placeholder="Aarav Mehta"
              className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={inputStyle}
            />
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                {fieldErrors.fullName}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              Email address
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              maxLength={190}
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
              htmlFor="register-password"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              Password (at least 8 characters)
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={100}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, password: '' }));
                }}
                placeholder="Enter a strong password"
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

          <div>
            <label
              htmlFor="register-confirm-password"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              Confirm password
            </label>
            <div className="relative">
              <input
                id="register-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={100}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                }}
                placeholder="Re-enter your password"
                className="w-full rounded-[11px] border pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {showConfirmPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="register-submit-btn"
            className="glass-cta w-full py-2.5 text-sm font-medium text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            style={{ backgroundColor: 'var(--brand-cta)' }}
          >
            {submitting ? 'Creating account...' : 'Create Account & Continue'}
          </button>
        </form>

        <p
          className="text-center text-xs"
          style={{ color: 'var(--text-secondary)' }}
        >
          Already have an account?{' '}
          <button
            type="button"
            onClick={onNavigateLogin}
            data-testid="register-goto-login-btn"
            className="font-semibold underline cursor-pointer"
            style={{ color: 'var(--brand-primary)' }}
          >
            Sign in
          </button>
        </p>
      </section>
    </AuthShellLayout>
  );
}
