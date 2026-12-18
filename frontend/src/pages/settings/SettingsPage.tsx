import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import type { OwnerProfileResponse } from '../../services/apiTypes';
import { businessService } from '../../services/businessService';
import { ownerService } from '../../services/ownerService';
import {
  mapBusinessConfigDtoToView,
  mapSettingsApiError,
  type BusinessConfigurationView,
} from '../../services/settingsAdapter';
import type { CurrencyCode, ThemeMode } from '../../types/dashboard';
import { AlertCircleIcon } from '../../components/Icons';
import { AccountSettingsSection } from './components/AccountSettingsSection';
import { BusinessProfileSection } from './components/BusinessProfileSection';
import { PreferencesSettingsSection } from './components/PreferencesSettingsSection';
import { SecuritySettingsSection } from './components/SecuritySettingsSection';

export type SettingsSectionId = 'account' | 'business' | 'preferences' | 'security';

const SETTINGS_SECTIONS: ReadonlyArray<{
  readonly id: SettingsSectionId;
  readonly label: string;
  readonly caption: string;
}> = [
  { id: 'account', label: 'Account', caption: 'Owner identity' },
  { id: 'business', label: 'Business Profile', caption: 'Workspace & baseline' },
  { id: 'preferences', label: 'Preferences', caption: 'Currency & theme' },
  { id: 'security', label: 'Security', caption: 'Password & session' },
];

function isAbortFailure(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

interface SettingsPageProps {
  theme: ThemeMode;
  onSetTheme: (next: ThemeMode) => void;
  onChangeDisplayCurrency: (nextCurrency: CurrencyCode) => void;
  onLogout: () => void;
}

export function SettingsPage({
  theme,
  onSetTheme,
  onChangeDisplayCurrency,
  onLogout,
}: SettingsPageProps) {
  const { owner, updateOwnerProfile } = useAuth();
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('account');
  const [config, setConfig] = useState<BusinessConfigurationView | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      seqRef.current += 1;
      abortRef.current?.abort();
      setConfig(null);
    };
  }, []);

  const loadConfiguration = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const seq = ++seqRef.current;
    setLoadingConfig(true);
    setConfigError(null);

    try {
      const dto = await businessService.getConfiguration(controller.signal);
      if (!mountedRef.current || controller.signal.aborted || seq !== seqRef.current) {
        return;
      }
      const view = mapBusinessConfigDtoToView(dto);
      setConfig(view);
      onChangeDisplayCurrency(view.displayCurrency);
      setLoadingConfig(false);
    } catch (err) {
      if (
        isAbortFailure(err) ||
        !mountedRef.current ||
        controller.signal.aborted ||
        seq !== seqRef.current
      ) {
        return;
      }
      setConfigError(
        mapSettingsApiError(err, 'Unable to load business configuration.').message
      );
      setLoadingConfig(false);
    }
  }, [onChangeDisplayCurrency]);

  useEffect(() => {
    setConfig(null);
    void loadConfiguration();
  }, [owner?.id, owner?.business?.id, loadConfiguration]);

  const handleOwnerUpdated = (updated: OwnerProfileResponse) => {
    updateOwnerProfile(updated);
  };

  const handleBusinessConfigUpdated = async (updated: BusinessConfigurationView) => {
    setConfig(updated);
    try {
      const refreshedOwner = await ownerService.getCurrentOwner();
      if (mountedRef.current) {
        updateOwnerProfile(refreshedOwner);
      }
    } catch {
      if (mountedRef.current && owner?.business) {
        updateOwnerProfile({
          ...owner,
          business: {
            ...owner.business,
            businessName: updated.businessName,
            businessType: updated.businessType,
            location: updated.location,
            displayCurrency: updated.displayCurrency,
          },
        });
      }
    }
  };

  const handleDisplayCurrencyPersisted = async (nextCurrency: CurrencyCode) => {
    onChangeDisplayCurrency(nextCurrency);
    setConfig((prev) => (prev ? { ...prev, displayCurrency: nextCurrency } : prev));
    if (owner?.business) {
      updateOwnerProfile({
        ...owner,
        business: {
          ...owner.business,
          displayCurrency: nextCurrency,
        },
      });
    }
    try {
      const refreshedOwner = await ownerService.getCurrentOwner();
      if (mountedRef.current) {
        updateOwnerProfile(refreshedOwner);
      }
    } catch {
      // Optimistic AuthContext sync above already reflects saved currency
    }
  };

  if (!owner) {
    return null;
  }

  const requiresBusinessConfig = activeSection === 'business' || activeSection === 'preferences';

  return (
    <div className="mx-auto max-w-[840px] space-y-6 py-4 sm:py-6">
      <header className="space-y-1.5">
        <h1
          className="text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          Settings
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Manage your account profile, business workspace, display currency, appearance, and password.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[210px_1fr] md:items-start">
        {/* Section Navigation */}
        <nav
          aria-label="Settings sections"
          role="tablist"
          className="glass-secondary flex gap-1.5 overflow-x-auto p-2 md:flex-col md:overflow-visible"
        >
          {SETTINGS_SECTIONS.map((section) => {
            const active = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`settings-tab-${section.id}`}
                onClick={() => setActiveSection(section.id)}
                className="shrink-0 rounded-[12px] px-3.5 py-2.5 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={{
                  backgroundColor: active ? 'var(--brand-soft)' : 'transparent',
                  color: active ? 'var(--nav-active-fg)' : 'var(--text-secondary)',
                }}
              >
                <span className="block text-sm font-medium">{section.label}</span>
                <span
                  className="hidden md:block text-[11px] mt-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {section.caption}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Active Settings Section Content */}
        <div className="min-w-0">
          {activeSection === 'account' && (
            <AccountSettingsSection
              owner={owner}
              onOwnerUpdated={handleOwnerUpdated}
            />
          )}

          {requiresBusinessConfig && loadingConfig && !config && (
            <div
              data-testid="settings-loading-state"
              aria-busy="true"
              className="glass-primary p-6 sm:p-8 space-y-4"
            >
              <div className="h-5 w-44 rounded-full animate-pulse" style={{ backgroundColor: 'var(--glass-secondary-bg)' }} />
              <div className="h-10 w-full rounded-[11px] animate-pulse" style={{ backgroundColor: 'var(--glass-secondary-bg)' }} />
              <div className="h-10 w-full rounded-[11px] animate-pulse" style={{ backgroundColor: 'var(--glass-secondary-bg)' }} />
            </div>
          )}

          {requiresBusinessConfig && !loadingConfig && configError && !config && (
            <div
              role="alert"
              data-testid="settings-error-banner"
              className="glass-primary p-6 sm:p-8 space-y-4"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircleIcon className="h-5 w-5 shrink-0 mt-0.5" style={{ color: 'var(--expense-fg)' }} />
                <div className="space-y-1">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Unable to load business configuration
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {configError}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void loadConfiguration()}
                data-testid="settings-retry-btn"
                className="glass-cta px-4 py-2 text-xs font-medium text-white cursor-pointer"
                style={{ backgroundColor: 'var(--brand-cta)' }}
              >
                Retry
              </button>
            </div>
          )}

          {activeSection === 'business' && config && (
            <BusinessProfileSection
              config={config}
              onConfigUpdated={handleBusinessConfigUpdated}
            />
          )}

          {activeSection === 'preferences' && config && (
            <PreferencesSettingsSection
              config={config}
              theme={theme}
              onSetTheme={onSetTheme}
              onDisplayCurrencyPersisted={handleDisplayCurrencyPersisted}
            />
          )}

          {activeSection === 'security' && (
            <SecuritySettingsSection onLogout={onLogout} />
          )}
        </div>
      </div>
    </div>
  );
}
