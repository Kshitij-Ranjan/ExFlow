import { useEffect, useState } from 'react';
import type { ThemeMode } from '../../types/dashboard';
import { CloseIcon, ExFlowMark, MenuIcon, MoonIcon, SunIcon } from '../../components/Icons';

interface LandingHeaderProps {
  readonly theme: ThemeMode;
  readonly onToggleTheme: () => void;
  readonly onScrollToSection: (sectionId: string) => void;
  readonly onNavigateLogin: () => void;
  readonly onNavigateRegister: () => void;
}

const NAV_ITEMS = [
  { label: 'Platform', targetId: 'financial-clarity' },
  { label: 'Features', targetId: 'capabilities' },
  { label: 'About', targetId: 'designed-for-owners' },
] as const;

export function LandingHeader({
  theme,
  onToggleTheme,
  onScrollToSection,
  onNavigateLogin,
  onNavigateRegister,
}: LandingHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleMobileSectionClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    onScrollToSection(sectionId);
  };

  return (
    <>
      {/* Subtle Top Scroll Progress Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent"
      >
        <div
          data-scroll-progress
          data-testid="landing-scroll-progress"
          className="h-full w-full will-change-transform"
          style={{
            transform: 'scaleX(0)',
            transformOrigin: 'left center',
            background: 'linear-gradient(90deg, #67C5B5 0%, #F5D7A0 100%)',
          }}
        />
      </div>

      {/* Fixed Minimal Header Transitioning Smoothly on Scroll */}
      <header
        data-testid="landing-header"
        data-scrolled="false"
        data-past-hero="false"
        className="landing-header fixed inset-x-0 top-0 z-40"
      >
        <div className="mx-auto flex h-16 sm:h-[72px] w-full max-w-[1440px] items-center justify-between px-6 sm:px-10 lg:px-14">
          <a
            href="#hero"
            onClick={(event) => {
              event.preventDefault();
              onScrollToSection('hero');
            }}
            className="group inline-flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#67C5B5]"
            style={{ color: 'var(--landing-nav-fg)' }}
          >
            <ExFlowMark
              className="h-6 w-6 transition-transform duration-300 group-hover:scale-105"
              style={{ color: 'var(--landing-nav-brand)' }}
            />
            <span className="text-[15px] font-medium tracking-[0.06em] uppercase">
              ExFlow
            </span>
          </a>

          {/* Minimal Desktop Navigation */}
          <nav
            aria-label="Primary landing navigation"
            className="hidden md:flex items-center gap-8 lg:gap-10"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.targetId}
                href={`#${item.targetId}`}
                onClick={(event) => {
                  event.preventDefault();
                  onScrollToSection(item.targetId);
                }}
                data-testid={`landing-nav-${item.targetId}`}
                className="landing-nav-link text-[13px] font-normal tracking-[0.03em] hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#67C5B5]"
                style={{ color: 'var(--landing-nav-muted)' }}
              >
                {item.label}
              </a>
            ))}

            <span
              aria-hidden="true"
              className="h-3.5 w-px"
              style={{ backgroundColor: 'var(--landing-nav-rule)' }}
            />

            <button
              type="button"
              onClick={onNavigateLogin}
              data-testid="home-header-login-btn"
              className="landing-nav-link cursor-pointer text-[13px] font-normal tracking-[0.03em] hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#67C5B5]"
              style={{ color: 'var(--landing-nav-fg)' }}
            >
              Login
            </button>

            <button
              type="button"
              onClick={onNavigateRegister}
              data-testid="home-header-register-btn"
              className="landing-cta-outline cursor-pointer rounded-[4px] border px-4 py-2 text-[12px] font-medium uppercase tracking-[0.11em] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D7A0]"
              style={{
                borderColor: 'var(--landing-nav-accent)',
                color: 'var(--landing-nav-accent)',
              }}
            >
              Get Started
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={
                theme === 'light'
                  ? 'Switch editorial sections to dark palette'
                  : 'Switch editorial sections to light palette'
              }
              data-testid="landing-theme-toggle-btn"
              className="theme-toggle-btn cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-[4px] border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#67C5B5]"
              style={{
                borderColor: 'var(--landing-nav-rule)',
                color: 'var(--landing-nav-muted)',
              }}
            >
              {theme === 'light' ? (
                <MoonIcon className="h-3.5 w-3.5" />
              ) : (
                <SunIcon className="h-3.5 w-3.5" />
              )}
            </button>
          </nav>

          {/* Mobile Controls */}
          <div className="flex items-center gap-2.5 md:hidden">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="theme-toggle-btn cursor-pointer inline-flex h-9 w-9 items-center justify-center rounded-[4px] border"
              style={{
                borderColor: 'var(--landing-nav-rule)',
                color: 'var(--landing-nav-fg)',
              }}
            >
              {theme === 'light' ? (
                <MoonIcon className="h-4 w-4" />
              ) : (
                <SunIcon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              data-testid="landing-mobile-menu-btn"
              className="cursor-pointer inline-flex h-9 w-9 items-center justify-center rounded-[4px] border"
              style={{
                borderColor: 'var(--landing-nav-rule)',
                color: 'var(--landing-nav-fg)',
              }}
            >
              <MenuIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Overlay */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          data-testid="landing-mobile-menu"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[#07202A]/96 px-6 py-6 text-[#F6F2EA] backdrop-blur-md md:hidden"
        >
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-3">
              <ExFlowMark className="h-6 w-6 text-[#67C5B5]" />
              <span className="text-[15px] font-medium tracking-[0.06em] uppercase">
                ExFlow
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-white/20 text-[#F6F2EA]"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>

          <nav aria-label="Mobile sections" className="flex flex-col gap-6 py-10">
            {NAV_ITEMS.map((item, idx) => (
              <a
                key={item.targetId}
                href={`#${item.targetId}`}
                onClick={(event) => {
                  event.preventDefault();
                  handleMobileSectionClick(item.targetId);
                }}
                className="flex items-baseline gap-4 border-b border-white/10 pb-4"
              >
                <span className="text-xs font-medium tracking-[0.12em] text-[#67C5B5]">
                  0{idx + 1}
                </span>
                <span className="font-editorial-display text-2xl font-normal text-[#F6F2EA]">
                  {item.label}
                </span>
              </a>
            ))}
          </nav>

          <div className="flex flex-col gap-3 border-t border-white/12 pt-6">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateRegister();
              }}
              className="w-full rounded-[4px] bg-[#F5D7A0] px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#092430]"
            >
              Get Started
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateLogin();
              }}
              className="w-full rounded-[4px] border border-white/25 px-5 py-3 text-xs font-medium uppercase tracking-[0.12em] text-[#F6F2EA]"
            >
              Login
            </button>
          </div>
        </div>
      )}
    </>
  );
}
