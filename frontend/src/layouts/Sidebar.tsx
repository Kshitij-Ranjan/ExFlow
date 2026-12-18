import { useEffect } from 'react';
import type { BusinessOwnerProfile, NavigationRoute } from '../types/dashboard';
import {
  AnalyticsIcon,
  CloseIcon,
  DashboardIcon,
  ExFlowMark,
  LogoutIcon,
  ObligationsIcon,
  SettingsIcon,
  TransactionsIcon,
} from '../components/Icons';

interface NavItemConfig {
  id: NavigationRoute;
  label: string;
  icon: typeof DashboardIcon;
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', icon: DashboardIcon },
  { id: 'transactions', label: 'Transactions', icon: TransactionsIcon },
  { id: 'analytics', label: 'Expense Analytics', icon: AnalyticsIcon },
  { id: 'receivables-payables', label: 'Receivables & Payables', icon: ObligationsIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

interface SidebarProps {
  activeRoute: NavigationRoute | null;
  onSelectRoute: (route: NavigationRoute) => void;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  owner: BusinessOwnerProfile;
  onLogout?: () => void;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function Sidebar({
  activeRoute,
  onSelectRoute,
  collapsed,
  mobileOpen,
  onCloseMobile,
  owner,
  onLogout,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleNavClick = (route: NavigationRoute) => {
    onSelectRoute(route);
    onCloseMobile();
  };

  const renderSidebarBody = (isCollapsed: boolean, isMobileDrawer = false) => (
    <div
      data-testid={isMobileDrawer ? 'floating-mobile-sidebar' : 'floating-sidebar'}
      className="glass-floating-sidebar flex h-full flex-col justify-between"
    >
      <div>
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center border-b ${
            isCollapsed ? 'justify-center px-3' : 'justify-between px-5'
          }`}
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] rounded-md"
            title={isCollapsed ? 'ExFlow — Expense-Flow' : undefined}
          >
            <ExFlowMark className="h-7 w-7 shrink-0 text-[var(--brand-primary)]" />
            {!isCollapsed && (
              <span
                className="text-[17px] font-semibold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                ExFlow
              </span>
            )}
          </button>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Main navigation" className="px-3 py-4">
          <ul className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute !== null && activeRoute === item.id;
              return (
                <li key={item.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    title={isCollapsed ? item.label : undefined}
                    className={`relative flex w-full items-center text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer ${
                      isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3.5 py-2.5'
                    } ${
                      isActive
                        ? 'glass-nav-active'
                        : 'glass-nav-item'
                    }`}
                    style={
                      isActive
                        ? undefined
                        : { color: 'var(--text-muted)' }
                    }
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r"
                        style={{ backgroundColor: 'var(--nav-active-indicator)' }}
                      />
                    )}
                    <Icon
                      className="h-[18px] w-[18px] shrink-0 transition-colors duration-200"
                      style={{ color: isActive ? 'var(--nav-active-indicator)' : undefined }}
                    />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </button>

                  {/* Tooltip in collapsed desktop/tablet mode */}
                  {isCollapsed && (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute left-full top-1/2 z-40 ml-2.5 -translate-y-1/2 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
                      style={{
                        backgroundColor: 'var(--tooltip-bg)',
                        color: 'var(--tooltip-fg)',
                      }}
                    >
                      {item.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {/* Owner Profile Footer */}
      <div
        className="border-t p-3 space-y-1.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          onClick={() => handleNavClick('settings')}
          title={isCollapsed ? `${owner.ownerName} · ${owner.businessName}` : undefined}
          className={`flex w-full items-center rounded-md p-2 text-left transition-colors hover:bg-[var(--bg-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer ${
            isCollapsed ? 'justify-center' : 'gap-3'
          }`}
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-semibold"
            style={{
              backgroundColor: 'var(--brand-soft)',
              color: 'var(--nav-active-fg)',
            }}
          >
            {getInitials(owner.ownerName)}
          </span>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p
                className="truncate text-sm font-medium leading-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {owner.ownerName}
              </p>
              <p
                className="truncate text-xs leading-tight mt-0.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                {owner.businessName}
              </p>
            </div>
          )}
        </button>

        {onLogout && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onLogout();
            }}
            data-testid="sidebar-logout-btn"
            title={isCollapsed ? 'Sign Out' : undefined}
            className={`glass-nav-item flex w-full items-center px-3 py-2 text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
              isCollapsed ? 'justify-center' : 'gap-2.5'
            }`}
            style={{ color: 'var(--text-secondary)' }}
          >
            <LogoutIcon className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Sign Out</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop & Tablet Detached Floating Rail */}
      <aside
        className={`hidden md:block shrink-0 transition-[width] duration-200 ease-out ${
          collapsed ? 'md:w-[108px] lg:w-[118px]' : 'md:w-[280px] lg:w-[290px]'
        }`}
      >
        <div
          className="fixed top-4 bottom-4 left-4 lg:top-[22px] lg:bottom-[22px] lg:left-[22px] z-30 transition-[width] duration-200 ease-out"
          style={{ width: collapsed ? '76px' : '248px' }}
        >
          {renderSidebarBody(collapsed, false)}
        </div>
      </aside>

      {/* Mobile Floating Glass Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/45 transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[280px] max-w-[88vw] h-full p-3.5">
            {renderSidebarBody(false, true)}
          </div>
        </div>
      )}
    </>
  );
}
