import { useEffect, useState, type ReactNode } from 'react';
import type {
  BusinessOwnerProfile,
  CurrencyCode,
  NavigationRoute,
  ThemeMode,
} from '../types/dashboard';
import { BackgroundStage } from './BackgroundStage';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

interface DashboardLayoutProps {
  activeRoute: NavigationRoute | null;
  onSelectRoute: (route: NavigationRoute) => void;
  displayCurrency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  owner: BusinessOwnerProfile;
  onLogout?: () => void;
  children: ReactNode;
}

export function DashboardLayout({
  activeRoute,
  onSelectRoute,
  displayCurrency,
  onChangeCurrency,
  theme,
  onToggleTheme,
  owner,
  onLogout,
  children,
}: DashboardLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768 && window.innerWidth < 1200;
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px) and (max-width: 1199px)');
    const handleResize = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setSidebarCollapsed(true);
      }
    };
    media.addEventListener('change', handleResize);
    return () => media.removeEventListener('change', handleResize);
  }, []);

  return (
    <div
      className="relative isolate min-h-screen flex"
      style={{ color: 'var(--text-primary)' }}
    >
      <BackgroundStage theme={theme} />

      <Sidebar
        activeRoute={activeRoute}
        onSelectRoute={onSelectRoute}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        owner={owner}
        onLogout={onLogout}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <Topbar
          activeRoute={activeRoute}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          displayCurrency={displayCurrency}
          baseCurrency={owner.baseCurrency}
          onChangeCurrency={onChangeCurrency}
          theme={theme}
          onToggleTheme={onToggleTheme}
          owner={owner}
          onNavigateSettings={() => onSelectRoute('settings')}
          onLogout={onLogout}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1360px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
