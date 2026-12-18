import { useEffect, useRef, useState, type FormEvent } from 'react';
import { businessService } from '../../../services/businessService';
import {
  mapBusinessConfigDtoToView,
  mapSettingsApiError,
  type BusinessConfigurationView,
} from '../../../services/settingsAdapter';
import { formatMoney, formatShortDate, formatTimestamp } from '../../../utils/currency';
import { AlertCircleIcon, CheckCircleIcon, InfoIcon } from '../../../components/Icons';

interface BusinessProfileSectionProps {
  config: BusinessConfigurationView;
  onConfigUpdated: (updated: BusinessConfigurationView) => Promise<void> | void;
}

export function BusinessProfileSection({
  config,
  onConfigUpdated,
}: BusinessProfileSectionProps) {
  const [businessName, setBusinessName] = useState(config.businessName);
  const [businessType, setBusinessType] = useState(config.businessType);
  const [location, setLocation] = useState(config.location);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const savingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setBusinessName(config.businessName);
    setBusinessType(config.businessType);
    setLocation(config.location);
  }, [config.businessId, config.businessName, config.businessType, config.location]);

  const trimmedName = businessName.trim();
  const trimmedType = businessType.trim();
  const trimmedLocation = location.trim();

  const isDirty =
    trimmedName !== config.businessName ||
    trimmedType !== config.businessType ||
    trimmedLocation !== config.location;

  const handleReset = () => {
    setBusinessName(config.businessName);
    setBusinessType(config.businessType);
    setLocation(config.location);
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (savingRef.current || saving) return;

    const nextErrors: Record<string, string> = {};
    if (!trimmedName) {
      nextErrors.businessName = 'Business name is required.';
    } else if (trimmedName.length > 150) {
      nextErrors.businessName = 'Business name must be at most 150 characters.';
    }
    if (!trimmedType) {
      nextErrors.businessType = 'Business type is required.';
    } else if (trimmedType.length > 80) {
      nextErrors.businessType = 'Business type must be at most 80 characters.';
    }
    if (!trimmedLocation) {
      nextErrors.location = 'Business location is required.';
    } else if (trimmedLocation.length > 150) {
      nextErrors.location = 'Location must be at most 150 characters.';
    }

    setFieldErrors(nextErrors);
    setFormError(null);
    setSuccessMessage(null);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const dto = await businessService.updateProfile({
        businessName: trimmedName,
        businessType: trimmedType,
        location: trimmedLocation,
      });
      if (!mountedRef.current) return;
      const view = mapBusinessConfigDtoToView(dto);
      await onConfigUpdated(view);
      if (mountedRef.current) {
        setSuccessMessage('Business profile saved.');
      }
    } catch (err) {
      if (!mountedRef.current) return;
      const mapped = mapSettingsApiError(err, 'Unable to update business profile.');
      setFieldErrors(mapped.fieldErrors);
      setFormError(mapped.message);
    } finally {
      savingRef.current = false;
      if (mountedRef.current) {
        setSaving(false);
      }
    }
  };

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--text-primary)',
  };

  return (
    <section
      aria-label="Business profile settings"
      data-testid="settings-section-business"
      className="space-y-6"
    >
      <div className="glass-primary p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            Business Profile
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Update your workspace identity. ExFlow V1 supports one business workspace per owner.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="settings-biz-name"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              Business Name
            </label>
            <input
              id="settings-biz-name"
              type="text"
              maxLength={150}
              value={businessName}
              onChange={(e) => {
                setBusinessName(e.target.value);
                setSuccessMessage(null);
              }}
              className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={inputStyle}
            />
            {fieldErrors.businessName && (
              <p role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--expense-fg)' }}>
                {fieldErrors.businessName}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-biz-type"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Business Type
              </label>
              <input
                id="settings-biz-type"
                type="text"
                maxLength={80}
                value={businessType}
                onChange={(e) => {
                  setBusinessType(e.target.value);
                  setSuccessMessage(null);
                }}
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              {fieldErrors.businessType && (
                <p role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--expense-fg)' }}>
                  {fieldErrors.businessType}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-biz-location"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Location
              </label>
              <input
                id="settings-biz-location"
                type="text"
                maxLength={150}
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setSuccessMessage(null);
                }}
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              {fieldErrors.location && (
                <p role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--expense-fg)' }}>
                  {fieldErrors.location}
                </p>
              )}
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              data-testid="settings-business-error"
              className="flex items-center gap-2 rounded-[10px] border px-3.5 py-2.5 text-xs font-medium"
              style={{
                borderColor: 'var(--expense-fg)',
                backgroundColor: 'var(--expense-bg)',
                color: 'var(--expense-fg)',
              }}
            >
              <AlertCircleIcon className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              data-testid="settings-business-success"
              className="flex items-center gap-2 rounded-[10px] border px-3.5 py-2.5 text-xs font-medium"
              style={{
                borderColor: 'var(--accent-positive)',
                backgroundColor: 'var(--income-bg)',
                color: 'var(--income-fg)',
              }}
            >
              <CheckCircleIcon className="h-4 w-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          <div
            className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={handleReset}
              disabled={!isDirty || saving}
              className="glass-control px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              style={{ color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !isDirty}
              data-testid="settings-business-save-btn"
              className="glass-cta px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      {/* Immutable Financial Baseline */}
      <div className="glass-secondary p-6 sm:p-7 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Protected Accounting Baseline
            </h3>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Locked at onboarding on {formatTimestamp(config.onboardedAt)} so historical ledger conversions remain consistent.
            </p>
          </div>
          <span
            className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium shrink-0"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--text-secondary)',
            }}
          >
            Read-only
          </span>
        </div>

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <dt style={{ color: 'var(--text-muted)' }}>Business Base Currency</dt>
            <dd
              data-testid="settings-readonly-base-currency"
              className="mt-1 text-sm font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              {config.baseCurrency}
            </dd>
          </div>

          <div>
            <dt style={{ color: 'var(--text-muted)' }}>Opening Balance (as of {formatShortDate(config.openingBalanceAsOfDate)})</dt>
            <dd
              data-testid="settings-readonly-opening-balance"
              className="mt-1 text-sm font-semibold tabular-nums"
              style={{ color: 'var(--text-primary)' }}
            >
              {formatMoney(config.openingBalanceAmount, config.openingBalanceCurrency)}
            </dd>
          </div>
        </dl>

        <div className="flex items-start gap-2 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          <InfoIcon className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>
            Transactions dated on or before {formatShortDate(config.openingBalanceAsOfDate)} remain historical entries and are excluded from the current balance above this baseline.
          </span>
        </div>
      </div>
    </section>
  );
}
