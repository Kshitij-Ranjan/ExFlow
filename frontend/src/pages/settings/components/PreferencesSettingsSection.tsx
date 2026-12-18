import { useEffect, useRef, useState, type FormEvent } from 'react';
import { businessService } from '../../../services/businessService';
import type { DisplayCurrencyResolution } from '../../../services/apiTypes';
import {
  mapSettingsApiError,
  type BusinessConfigurationView,
} from '../../../services/settingsAdapter';
import type { CurrencyCode, ThemeMode } from '../../../types/dashboard';
import { BASE_CURRENCY_OPTIONS } from '../../../utils/currency';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  InfoIcon,
  MoonIcon,
  SunIcon,
} from '../../../components/Icons';

interface PreferencesSettingsSectionProps {
  config: BusinessConfigurationView;
  theme: ThemeMode;
  onSetTheme: (next: ThemeMode) => void;
  onDisplayCurrencyPersisted: (nextCurrency: CurrencyCode) => Promise<void> | void;
}

export function PreferencesSettingsSection({
  config,
  theme,
  onSetTheme,
  onDisplayCurrencyPersisted,
}: PreferencesSettingsSectionProps) {
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(config.displayCurrency);
  const [savingCurrency, setSavingCurrency] = useState(false);
  const [currencyError, setCurrencyError] = useState<string | null>(null);
  const [currencySuccess, setCurrencySuccess] = useState<string | null>(null);
  const [lastResolution, setLastResolution] = useState<DisplayCurrencyResolution | null>(null);

  const savingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setSelectedCurrency(config.displayCurrency);
  }, [config.businessId, config.displayCurrency]);

  const isDirty = selectedCurrency !== config.displayCurrency;
  const option3Unavailable = selectedCurrency !== config.baseCurrency;

  const handleSaveCurrency = async (event: FormEvent) => {
    event.preventDefault();
    if (savingRef.current || savingCurrency) return;

    setCurrencyError(null);
    setCurrencySuccess(null);
    savingRef.current = true;
    setSavingCurrency(true);
    try {
      const response = await businessService.updateDisplayCurrency({
        displayCurrency: selectedCurrency,
      });
      if (!mountedRef.current) return;
      setLastResolution(response.displayResolution);
      await onDisplayCurrencyPersisted(response.displayCurrency);
      if (mountedRef.current) {
        setCurrencySuccess(`Saved ${response.displayCurrency} as your default display currency.`);
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setCurrencyError(mapSettingsApiError(err, 'Unable to update display currency preference.').message);
    } finally {
      savingRef.current = false;
      if (mountedRef.current) {
        setSavingCurrency(false);
      }
    }
  };

  return (
    <section
      aria-label="Workspace preferences"
      data-testid="settings-section-preferences"
      className="space-y-6"
    >
      {/* Currency Preferences */}
      <div className="glass-primary p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            Currency Preferences
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Choose the presentation currency used across Dashboard and Transactions without modifying stored {config.baseCurrency} ledger amounts.
          </p>
        </div>

        <form onSubmit={handleSaveCurrency} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Business Base Currency (Immutable)
              </span>
              <div
                data-testid="settings-pref-base-currency"
                className="rounded-[11px] border px-3.5 py-2.5 text-sm font-medium opacity-80"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {config.baseCurrency}
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-display-currency"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Default Display Currency
              </label>
              <select
                id="settings-display-currency"
                value={selectedCurrency}
                onChange={(e) => {
                  setSelectedCurrency(e.target.value as CurrencyCode);
                  setCurrencySuccess(null);
                  setCurrencyError(null);
                }}
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {BASE_CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.code} — {opt.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {option3Unavailable && (
            <div
              data-testid="settings-currency-option3-notice"
              className="glass-secondary flex items-start gap-2.5 p-3.5 text-xs leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              <InfoIcon className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--brand-primary)' }} />
              <span>
                {lastResolution?.status === 'UNAVAILABLE' &&
                lastResolution.requestedCurrency === selectedCurrency &&
                lastResolution.unavailabilityReason
                  ? lastResolution.unavailabilityReason
                  : `Display conversion from ${config.baseCurrency} to ${selectedCurrency} is unavailable in V1. Dashboard and Transactions will show stored ${config.baseCurrency} values with an unavailable notice without inventing rates.`}
              </span>
            </div>
          )}

          {currencyError && (
            <div
              role="alert"
              data-testid="settings-currency-error"
              className="flex items-center gap-2 rounded-[10px] border px-3.5 py-2.5 text-xs font-medium"
              style={{
                borderColor: 'var(--expense-fg)',
                backgroundColor: 'var(--expense-bg)',
                color: 'var(--expense-fg)',
              }}
            >
              <AlertCircleIcon className="h-4 w-4 shrink-0" />
              <span>{currencyError}</span>
            </div>
          )}

          {currencySuccess && (
            <div
              role="status"
              data-testid="settings-currency-success"
              className="flex items-center gap-2 rounded-[10px] border px-3.5 py-2.5 text-xs font-medium"
              style={{
                borderColor: 'var(--accent-positive)',
                backgroundColor: 'var(--income-bg)',
                color: 'var(--income-fg)',
              }}
            >
              <CheckCircleIcon className="h-4 w-4 shrink-0" />
              <span>{currencySuccess}</span>
            </div>
          )}

          <div
            className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => {
                setSelectedCurrency(config.displayCurrency);
                setCurrencyError(null);
                setCurrencySuccess(null);
              }}
              disabled={!isDirty || savingCurrency}
              className="glass-control px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              style={{ color: 'var(--text-secondary)' }}
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={savingCurrency || !isDirty}
              data-testid="settings-currency-save-btn"
              className="glass-cta px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              {savingCurrency ? 'Saving...' : 'Save Currency Preference'}
            </button>
          </div>
        </form>
      </div>

      {/* Appearance Preferences */}
      <div className="glass-secondary p-6 sm:p-7 space-y-4">
        <div>
          <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            Appearance
          </h3>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Switch between ExFlow Light Mode and Dark Mode. Your choice persists automatically in this browser.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            data-testid="settings-theme-light-btn"
            aria-pressed={theme === 'light'}
            onClick={() => onSetTheme('light')}
            className="glass-control glass-interactive flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer"
            style={{
              borderColor: theme === 'light' ? 'var(--brand-primary)' : undefined,
              backgroundColor: theme === 'light' ? 'var(--brand-soft)' : undefined,
            }}
          >
            <div className="flex items-center gap-3">
              <SunIcon className="h-4 w-4 shrink-0" style={{ color: 'var(--text-primary)' }} />
              <div>
                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  Light Mode
                </p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Soft coastal paper tones
                </p>
              </div>
            </div>
            {theme === 'light' && (
              <span className="text-[11px] font-semibold" style={{ color: 'var(--brand-primary)' }}>
                Active
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="settings-theme-dark-btn"
            aria-pressed={theme === 'dark'}
            onClick={() => onSetTheme('dark')}
            className="glass-control glass-interactive flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer"
            style={{
              borderColor: theme === 'dark' ? 'var(--brand-primary)' : undefined,
              backgroundColor: theme === 'dark' ? 'var(--brand-soft)' : undefined,
            }}
          >
            <div className="flex items-center gap-3">
              <MoonIcon className="h-4 w-4 shrink-0" style={{ color: 'var(--text-primary)' }} />
              <div>
                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  Dark Mode
                </p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Deep teal glass palette
                </p>
              </div>
            </div>
            {theme === 'dark' && (
              <span className="text-[11px] font-semibold" style={{ color: 'var(--brand-primary)' }}>
                Active
              </span>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
