import { useRef, useState, type FormEvent } from 'react';
import type { ThemeMode } from '../../types/dashboard';
import { AuthShellLayout } from '../../components/AuthShellLayout';
import { AlertCircleIcon, InfoIcon } from '../../components/Icons';
import { useAuth } from '../../hooks/useAuth';
import { isApiError } from '../../services/apiErrors';
import type { BaseSelectableCurrency } from '../../services/apiTypes';
import { onboardingService } from '../../services/onboardingService';
import {
  BASE_CURRENCY_OPTIONS,
  BASE_CURRENCY_SET,
  getTodayUtcIso,
  mapApiErrorToFormState,
  validateSignedOpeningBalance,
} from '../../utils/authFormErrors';

interface OnboardingPageProps {
  readonly theme: ThemeMode;
  readonly onToggleTheme: () => void;
  readonly onOnboardingComplete: () => void;
  readonly onLogout: () => void;
}

export function OnboardingPage({
  theme,
  onToggleTheme,
  onOnboardingComplete,
  onLogout,
}: OnboardingPageProps) {
  const { owner, restoreSession } = useAuth();
  const todayUtc = getTodayUtcIso();

  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [location, setLocation] = useState('');
  const [baseCurrency, setBaseCurrency] = useState<BaseSelectableCurrency>('INR');
  const [openingBalanceAmount, setOpeningBalanceAmount] = useState('');
  const [openingBalanceDate, setOpeningBalanceDate] = useState(todayUtc);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const validateClientFields = (): { valid: boolean; normalizedOpeningBalance: string | null } => {
    const errors: Record<string, string> = {};
    const name = businessName.trim();
    const type = businessType.trim();
    const loc = location.trim();

    if (!name) {
      errors.businessName = 'Business name is required.';
    } else if (name.length > 150) {
      errors.businessName = 'Business name must be at most 150 characters.';
    }

    if (!type) {
      errors.businessType = 'Business type is required.';
    } else if (type.length > 80) {
      errors.businessType = 'Business type must be at most 80 characters.';
    }

    if (!loc) {
      errors.location = 'Business location is required.';
    } else if (loc.length > 150) {
      errors.location = 'Location must be at most 150 characters.';
    }

    if (!BASE_CURRENCY_SET.has(baseCurrency)) {
      errors.baseCurrency = 'Select one of INR, USD, EUR, GBP, SGD, or AED.';
    }

    const parsedOpening = validateSignedOpeningBalance(openingBalanceAmount);
    if (!openingBalanceAmount.trim()) {
      errors.openingBalanceAmount = 'Opening balance is required (enter 0.00 if starting at zero).';
    } else if (parsedOpening === null) {
      errors.openingBalanceAmount = 'Enter a valid signed decimal amount (up to 2 decimal places).';
    }

    const currentTodayUtc = getTodayUtcIso();
    if (!openingBalanceDate) {
      errors.openingBalanceDate = 'Opening balance effective date is required.';
    } else if (openingBalanceDate > currentTodayUtc) {
      errors.openingBalanceDate = `Opening balance date cannot be in the future (${currentTodayUtc} UTC).`;
    }

    setFieldErrors(errors);
    return {
      valid: Object.keys(errors).length === 0,
      normalizedOpeningBalance: parsedOpening,
    };
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) {
      return;
    }

    setFormError(null);
    const { valid, normalizedOpeningBalance } = validateClientFields();
    if (!valid || normalizedOpeningBalance === null) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onboardingService.completeOnboarding({
        businessName: businessName.trim(),
        businessType: businessType.trim(),
        location: location.trim(),
        baseCurrency,
        openingBalanceAmount: normalizedOpeningBalance,
        openingBalanceDate,
      });

      const refreshed = await restoreSession();
      if (refreshed?.onboarded) {
        onOnboardingComplete();
      }
    } catch (err) {
      const mapped = mapApiErrorToFormState(
        err,
        'Unable to complete onboarding. Please verify your entries.'
      );
      setFieldErrors(mapped.fieldErrors);
      setFormError(mapped.formError);

      if (isApiError(err) && err.errorCode === 'ALREADY_ONBOARDED') {
        const synced = await restoreSession();
        if (synced?.onboarded) {
          onOnboardingComplete();
        }
      }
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
      onLogout={onLogout}
      maxWidthClass="max-w-[660px]"
    >
      <section
        className="glass-primary p-6 sm:p-9 space-y-6"
        aria-labelledby="onboarding-heading"
      >
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.09em]"
            style={{ color: 'var(--accent-positive)' }}
          >
            Step 2 of 2 · Business Setup
          </p>
          <h1
            id="onboarding-heading"
            className="mt-2 text-2xl sm:text-[28px] font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Set up your business workspace{owner?.fullName ? `, ${owner.fullName.split(/\s+/)[0]}` : ''}
          </h1>
          <p
            className="mt-1.5 text-sm leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            Configure your single V1 workspace, authoritative base currency, and opening financial position.
          </p>
        </div>

        <div
          className="glass-secondary p-4 flex items-start gap-2.5 text-xs leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          <InfoIcon
            className="h-4 w-4 shrink-0 mt-0.5"
            style={{ color: 'var(--brand-primary)' }}
          />
          <p>
            Your <strong style={{ color: 'var(--text-primary)' }}>Opening Balance</strong> (positive, zero, or negative in{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{baseCurrency}</strong>) marks your business position at the end of its effective date. Future transactions after that date adjust your live balance, while display currency remains a separate presentation setting.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            data-testid="onboarding-error-banner"
            className="rounded-[14px] border p-3.5 flex items-start gap-2.5 text-xs sm:text-sm"
            style={{
              backgroundColor: 'var(--expense-bg)',
              borderColor: 'rgba(150, 69, 60, 0.35)',
              color: 'var(--expense-fg)',
            }}
          >
            <AlertCircleIcon className="h-4 w-4 shrink-0 mt-0.5" />
            <p className="leading-snug">{formError}</p>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="onb-business-name"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Business name
              </label>
              <input
                id="onb-business-name"
                type="text"
                maxLength={150}
                value={businessName}
                onChange={(e) => {
                  setBusinessName(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, businessName: '' }));
                }}
                placeholder="Mehta Wholesale Traders"
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              {fieldErrors.businessName && (
                <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                  {fieldErrors.businessName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="onb-business-type"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Business type
              </label>
              <input
                id="onb-business-type"
                type="text"
                maxLength={80}
                value={businessType}
                onChange={(e) => {
                  setBusinessType(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, businessType: '' }));
                }}
                placeholder="Wholesale & Distribution"
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              {fieldErrors.businessType && (
                <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                  {fieldErrors.businessType}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="onb-location"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Location
              </label>
              <input
                id="onb-location"
                type="text"
                maxLength={150}
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, location: '' }));
                }}
                placeholder="Jaipur, India"
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              {fieldErrors.location && (
                <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                  {fieldErrors.location}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="onb-base-currency"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Business base currency
              </label>
              <select
                id="onb-base-currency"
                value={baseCurrency}
                onChange={(e) => {
                  setBaseCurrency(e.target.value as BaseSelectableCurrency);
                  setFieldErrors((prev) => ({ ...prev, baseCurrency: '' }));
                }}
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
                style={inputStyle}
              >
                {BASE_CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {fieldErrors.baseCurrency && (
                <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                  {fieldErrors.baseCurrency}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="onb-opening-date"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Opening balance effective date (UTC)
              </label>
              <input
                id="onb-opening-date"
                type="date"
                max={todayUtc}
                value={openingBalanceDate}
                onChange={(e) => {
                  setOpeningBalanceDate(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, openingBalanceDate: '' }));
                }}
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              {fieldErrors.openingBalanceDate && (
                <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                  {fieldErrors.openingBalanceDate}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="onb-opening-amount"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Opening balance ({baseCurrency}) — negative, zero, or positive
              </label>
              <input
                id="onb-opening-amount"
                type="text"
                inputMode="decimal"
                value={openingBalanceAmount}
                onChange={(e) => {
                  setOpeningBalanceAmount(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, openingBalanceAmount: '' }));
                }}
                placeholder="e.g. 285000.00 or -50000.00"
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              {fieldErrors.openingBalanceAmount && (
                <p className="mt-1 text-xs" style={{ color: 'var(--expense-fg)' }}>
                  {fieldErrors.openingBalanceAmount}
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="onboarding-submit-btn"
            className="glass-cta w-full py-2.5 text-sm font-medium text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            style={{ backgroundColor: 'var(--brand-cta)' }}
          >
            {submitting ? 'Setting up workspace...' : 'Complete Business Setup'}
          </button>
        </form>
      </section>
    </AuthShellLayout>
  );
}
