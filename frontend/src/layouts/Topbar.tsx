import { useEffect, useRef, useState } from 'react';
import type {
  BusinessOwnerProfile,
  CurrencyCode,
  NavigationRoute,
  ThemeMode,
} from '../types/dashboard';
import { SUPPORTED_CURRENCIES } from '../utils/currency';
import {
  ChevronDownIcon,
  MenuIcon,
  MoonIcon,
  SidebarToggleIcon,
  SunIcon,
} from '../components/Icons';

const ROUTE_TITLES: Record<NavigationRoute, string> = {
  dashboard: 'Dashboard',
  transactions: 'Transactions',
  analytics: 'Expense Analytics',
  'receivables-payables': 'Receivables & Payables',
  settings: 'Settings',
};

interface TopbarProps {
  activeRoute: NavigationRoute | null;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  displayCurrency: CurrencyCode;
  baseCurrency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  owner: BusinessOwnerProfile;
  onNavigateSettings: () => void;
  onLogout?: () => void;
}

export function Topbar({
  activeRoute,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileMenu,
  displayCurrency,
  baseCurrency,
  onChangeCurrency,
  theme,
  onToggleTheme,
  owner,
  onNavigateSettings,
  onLogout,
}: TopbarProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileMenuOpen]);

  const initials = owner.ownerName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <header
      className="glass-shell sticky top-4 lg:top-[22px] z-20 mx-4 mt-4 md:ml-0 md:mr-4 lg:mr-[22px] lg:mt-[22px] flex h-16 items-center justify-between rounded-[20px] border px-4 sm:px-6"
      style={{
        boxShadow: 'inset 0 1px 0 var(--glass-shell-highlight), var(--glass-secondary-shadow)',
      }}
    >
      {/* Left: Sidebar toggle + Current page context */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="glass-control inline-flex md:hidden items-center justify-center p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <MenuIcon className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="glass-control hidden md:inline-flex items-center justify-center p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <SidebarToggleIcon className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="truncate text-sm font-medium"
            style={{ color: 'var(--text-primary)' }}
          >
            {activeRoute ? ROUTE_TITLES[activeRoute] : 'Page Not Found'}
          </span>
          <span
            className="hidden sm:inline-flex items-center rounded-[10px] px-2.5 py-0.5 text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--accent-positive-soft)',
              color: 'var(--income-fg)',
            }}
            title="Preview workspace running with clearly labeled sample financial data"
          >
            Sample Preview
          </span>
        </div>
      </div>

      {/* Right: Currency Selector, Theme Toggle, Owner Profile Menu */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Display Currency Selector */}
        <div className="relative flex items-center">
          <label htmlFor="display-currency-select" className="sr-only">
            Display currency
          </label>
          <select
            id="display-currency-select"
            value={displayCurrency}
            onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
            title={`Display currency (Business base: ${baseCurrency})`}
            className="glass-control appearance-none py-1.5 pl-2.5 pr-7 text-xs sm:text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
            style={{
              color: 'var(--text-primary)',
            }}
          >
            {(Object.keys(SUPPORTED_CURRENCIES) as CurrencyCode[]).map((code) => (
              <option key={code} value={code}>
                {code} ({SUPPORTED_CURRENCIES[code].symbol})
              </option>
            ))}
          </select>
          <ChevronDownIcon
            className="pointer-events-none absolute right-2 h-3.5 w-3.5"
            style={{ color: 'var(--text-secondary)' }}
          />
        </div>

        {/* Light / Dark Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          className="glass-control theme-toggle-btn inline-flex items-center justify-center p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
          style={{
            color: 'var(--text-secondary)',
          }}
        >
          <span className="inline-flex transition-transform duration-300 ease-in-out">
            {theme === 'light' ? <MoonIcon className="h-4 w-4" /> : <SunIcon className="h-4 w-4" />}
          </span>
        </button>

        {/* Owner Profile Menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setProfileMenuOpen((open) => !open)}
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            className="glass-control flex items-center gap-2 py-1 pl-1.5 pr-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-[8px] text-xs font-semibold"
              style={{
                backgroundColor: 'var(--brand-soft)',
                color: 'var(--nav-active-fg)',
              }}
            >
              {initials}
            </span>
            <span
              className="hidden lg:inline text-sm font-medium"
              style={{ color: 'var(--text-primary)' }}
            >
              {owner.ownerName}
            </span>
            <ChevronDownIcon
              className="hidden sm:block h-3.5 w-3.5"
              style={{ color: 'var(--text-secondary)' }}
            />
          </button>

          {profileMenuOpen && (
            <div
              role="menu"
              className="glass-overlay absolute right-0 mt-2 w-64 rounded-[18px] p-3.5 z-40"
            >
              <div className="border-b pb-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {owner.ownerName}
                </p>
                <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-secondary)' }}>
                  {owner.businessName}
                </p>
                <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  Base Currency: <strong style={{ color: 'var(--text-primary)' }}>{owner.baseCurrency}</strong> · {owner.location}
                </p>
              </div>
              <div className="pt-2 space-y-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onNavigateSettings();
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span>Business & Display Settings</span>
                  <span style={{ color: 'var(--text-muted)' }}>Preview</span>
                </button>
                {onLogout && (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="topbar-logout-btn"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
                    style={{ color: 'var(--expense-fg)' }}
                  >
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
