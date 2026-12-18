import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { OwnerProfileResponse } from '../../../services/apiTypes';
import { ownerService } from '../../../services/ownerService';
import { mapSettingsApiError } from '../../../services/settingsAdapter';
import { AlertCircleIcon, CheckCircleIcon } from '../../../components/Icons';

interface AccountSettingsSectionProps {
  owner: OwnerProfileResponse;
  onOwnerUpdated: (updated: OwnerProfileResponse) => void;
}

export function AccountSettingsSection({
  owner,
  onOwnerUpdated,
}: AccountSettingsSectionProps) {
  const [fullName, setFullName] = useState(owner.fullName);
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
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
    setFullName(owner.fullName);
  }, [owner.id, owner.fullName]);

  const trimmed = fullName.trim();
  const isDirty = trimmed !== owner.fullName;

  const handleReset = () => {
    setFullName(owner.fullName);
    setFieldError(null);
    setFormError(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (savingRef.current || saving) return;

    setFieldError(null);
    setFormError(null);
    setSuccessMessage(null);

    if (!trimmed) {
      setFieldError('Full name is required.');
      return;
    }
    if (trimmed.length > 120) {
      setFieldError('Full name must be at most 120 characters.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const updated = await ownerService.updateProfile({ fullName: trimmed });
      if (!mountedRef.current) return;
      onOwnerUpdated(updated);
      setSuccessMessage('Account profile updated.');
    } catch (err) {
      if (!mountedRef.current) return;
      const mapped = mapSettingsApiError(err, 'Unable to update account profile.');
      setFieldError(mapped.fieldErrors.fullName ?? null);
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
      aria-label="Account settings"
      data-testid="settings-section-account"
      className="glass-primary p-6 sm:p-8 space-y-6"
    >
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
          Account
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Manage your personal owner identity used across your ExFlow workspace.
        </p>
      </div>

      {/* Read-only identity metadata */}
      <dl
        className="glass-secondary grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 text-xs"
      >
        <div>
          <dt style={{ color: 'var(--text-muted)' }}>Account ID</dt>
          <dd
            data-testid="settings-account-id"
            className="mt-1 font-medium tabular-nums"
            style={{ color: 'var(--text-primary)' }}
          >
            Owner #{owner.id}
          </dd>
        </div>

        <div>
          <dt style={{ color: 'var(--text-muted)' }}>Associated Business</dt>
          <dd
            data-testid="settings-account-business"
            className="mt-1 font-medium"
            style={{ color: 'var(--text-primary)' }}
          >
            {owner.business?.businessName ?? 'Not onboarded'}
          </dd>
        </div>
      </dl>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="settings-owner-full-name"
            className="block text-xs font-medium mb-1.5"
            style={{ color: 'var(--text-secondary)' }}
          >
            Full Name
          </label>
          <input
            id="settings-owner-full-name"
            type="text"
            maxLength={120}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setFieldError(null);
              setSuccessMessage(null);
            }}
            className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            style={inputStyle}
          />
          {fieldError && (
            <p
              role="alert"
              data-testid="settings-account-name-error"
              className="mt-1.5 text-xs font-medium"
              style={{ color: 'var(--expense-fg)' }}
            >
              {fieldError}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="settings-owner-email"
              className="block text-xs font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              Email Address
            </label>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Verified sign-in identifier
            </span>
          </div>
          <input
            id="settings-owner-email"
            type="email"
            value={owner.email}
            readOnly
            disabled
            data-testid="settings-account-email"
            className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm opacity-75 cursor-not-allowed"
            style={inputStyle}
          />
          <p className="mt-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Email address changes are locked in V1 because changing a sign-in identifier requires email re-verification.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            data-testid="settings-account-error"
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
            data-testid="settings-account-success"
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
            data-testid="settings-account-save-btn"
            className="glass-cta px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--brand-cta)' }}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </section>
  );
}
