import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ownerService } from '../../../services/ownerService';
import { mapSettingsApiError } from '../../../services/settingsAdapter';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  EyeIcon,
  EyeOffIcon,
  InfoIcon,
} from '../../../components/Icons';

interface SecuritySettingsSectionProps {
  onLogout: () => void;
}

export function SecuritySettingsSection({ onLogout }: SecuritySettingsSectionProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    message: string;
    sessionPolicy: string;
  } | null>(null);

  const savingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }
    if (!newPassword) {
      errors.newPassword = 'New password is required.';
    } else if (newPassword.length < 8 || newPassword.length > 100) {
      errors.newPassword = 'New password must be between 8 and 100 characters.';
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.';
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = 'New password and confirmation do not match.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRequestSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (savingRef.current || saving) return;

    setFormError(null);
    setSuccessInfo(null);
    if (!validate()) {
      setAwaitingConfirmation(false);
      return;
    }
    setAwaitingConfirmation(true);
  };

  const handleConfirmChange = async () => {
    if (savingRef.current || saving) return;
    setFormError(null);
    if (!validate()) {
      setAwaitingConfirmation(false);
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const response = await ownerService.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!mountedRef.current) return;
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFieldErrors({});
      setAwaitingConfirmation(false);
      setSuccessInfo({
        message: response.message,
        sessionPolicy: response.sessionPolicy,
      });
    } catch (err) {
      if (!mountedRef.current) return;
      const mapped = mapSettingsApiError(err, 'Unable to update password right now.');
      setFieldErrors(mapped.fieldErrors);
      setFormError(mapped.message);
      setAwaitingConfirmation(false);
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
      aria-label="Account security settings"
      data-testid="settings-section-security"
      className="space-y-6"
    >
      <div className="glass-primary p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Security
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Update your account password. New passwords must be 8–100 characters long.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="glass-control inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium shrink-0 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            {showPasswords ? <EyeOffIcon className="h-3.5 w-3.5" /> : <EyeIcon className="h-3.5 w-3.5" />}
            <span>{showPasswords ? 'Hide' : 'Show'}</span>
          </button>
        </div>

        <form onSubmit={handleRequestSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="settings-current-password"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              Current Password
            </label>
            <input
              id="settings-current-password"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                setAwaitingConfirmation(false);
                setFieldErrors((prev) => ({ ...prev, currentPassword: '' }));
                setSuccessInfo(null);
              }}
              className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={inputStyle}
            />
            {fieldErrors.currentPassword && (
              <p
                role="alert"
                data-testid="settings-current-pw-error"
                className="mt-1.5 text-xs font-medium"
                style={{ color: 'var(--expense-fg)' }}
              >
                {fieldErrors.currentPassword}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-new-password"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                New Password
              </label>
              <input
                id="settings-new-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setAwaitingConfirmation(false);
                  setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                  setSuccessInfo(null);
                }}
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              {fieldErrors.newPassword && (
                <p
                  role="alert"
                  data-testid="settings-new-pw-error"
                  className="mt-1.5 text-xs font-medium"
                  style={{ color: 'var(--expense-fg)' }}
                >
                  {fieldErrors.newPassword}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-confirm-password"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Confirm New Password
              </label>
              <input
                id="settings-confirm-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setAwaitingConfirmation(false);
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                  setSuccessInfo(null);
                }}
                className="w-full rounded-[11px] border px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={inputStyle}
              />
              {fieldErrors.confirmPassword && (
                <p
                  role="alert"
                  data-testid="settings-confirm-pw-error"
                  className="mt-1.5 text-xs font-medium"
                  style={{ color: 'var(--expense-fg)' }}
                >
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              data-testid="settings-security-error"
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

          {successInfo && (
            <div
              role="status"
              data-testid="settings-security-success"
              className="rounded-[12px] border p-4 space-y-2"
              style={{
                borderColor: 'var(--accent-positive)',
                backgroundColor: 'var(--income-bg)',
                color: 'var(--income-fg)',
              }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <CheckCircleIcon className="h-4 w-4 shrink-0" />
                <span>{successInfo.message}</span>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {successInfo.sessionPolicy}
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onLogout}
                  data-testid="settings-post-pw-logout-btn"
                  className="glass-control px-3 py-1.5 text-xs font-medium cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Sign out of this tab now
                </button>
              </div>
            </div>
          )}

          {awaitingConfirmation && (
            <div
              data-testid="settings-pw-confirm-box"
              className="glass-secondary p-4 space-y-3"
            >
              <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                Confirm password update? You will need your new password the next time you sign in.
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setAwaitingConfirmation(false)}
                  className="glass-control px-3.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleConfirmChange()}
                  data-testid="settings-pw-confirm-submit-btn"
                  className="glass-cta px-4 py-1.5 text-xs font-medium text-white cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: 'var(--brand-cta)' }}
                >
                  {saving ? 'Updating...' : 'Confirm Password Change'}
                </button>
              </div>
            </div>
          )}

          {!awaitingConfirmation && (
            <div
              className="flex items-center justify-end gap-2.5 pt-3 border-t"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="submit"
                disabled={saving}
                data-testid="settings-pw-submit-btn"
                className="glass-cta px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--brand-cta)' }}
              >
                Update Password
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Honest Session Behavior Notice */}
      <div className="glass-secondary flex items-start gap-2.5 p-5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        <InfoIcon className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--brand-primary)' }} />
        <div>
          <p className="font-medium" style={{ color: 'var(--text-primary)' }}>
            Stateless Session Behavior
          </p>
          <p className="mt-1">
            ExFlow V1 stores your authentication token in this browser tab&apos;s session storage using stateless JWT validation. Updating your password prevents logins with your old password immediately; already-issued JWTs in other tabs or devices remain valid until expiration.
          </p>
        </div>
      </div>
    </section>
  );
}
