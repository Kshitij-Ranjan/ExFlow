import { useCallback, useRef, useState } from 'react';
import type { ThemeMode } from '../../types/dashboard';
import { LandingHeader } from './LandingHeader';
import { LandingHero } from './LandingHero';
import { LandingSections } from './LandingSections';
import {
  scrollToLandingSection,
  useLandingChoreography,
  usePrefersReducedMotion,
} from './useLandingEffects';

interface HomePageProps {
  readonly theme: ThemeMode;
  readonly onToggleTheme: () => void;
  readonly onNavigateLogin: () => void;
  readonly onNavigateRegister: () => void;
}

const RAIL_SECTIONS = [
  { id: 'hero', code: '01', label: 'Overview' },
  { id: 'financial-clarity', code: '02', label: 'Financial Clarity' },
  { id: 'capabilities', code: '03', label: 'Capabilities' },
  { id: 'designed-for-owners', code: '04', label: 'Business Owners' },
] as const;

const SECTION_IDS: readonly string[] = RAIL_SECTIONS.map((section) => section.id);

export function HomePage({
  theme,
  onToggleTheme,
  onNavigateLogin,
  onNavigateRegister,
}: HomePageProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [activeId, setActiveId] = useState<string>('hero');
  const [activeCapabilityIdx, setActiveCapabilityIdx] = useState<number>(0);

  const handleActiveSectionChange = useCallback((id: string) => {
    setActiveId((prev) => (prev === id ? prev : id));
  }, []);

  const handleActiveCapabilityChange = useCallback((idx: number) => {
    setActiveCapabilityIdx((prev) => (prev === idx ? prev : idx));
  }, []);

  useLandingChoreography({
    rootRef,
    sectionIds: SECTION_IDS,
    onActiveSectionChange: handleActiveSectionChange,
    onActiveCapabilityChange: handleActiveCapabilityChange,
  });

  const handleScrollToSection = useCallback(
    (sectionId: string) => {
      scrollToLandingSection(sectionId, reducedMotion);
    },
    [reducedMotion]
  );

  const handleScrollToCapability = useCallback(
    (idx: number) => {
      const target = rootRef.current?.querySelector<HTMLElement>(
        `[data-capability-step="${idx}"]`
      );
      if (!target) return;
      const top =
        target.getBoundingClientRect().top + window.scrollY - 120;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [reducedMotion]
  );

  const isOnDarkBackdrop = activeId === 'hero' || theme === 'dark';

  return (
    <div
      ref={rootRef}
      data-testid="landing-page"
      className="relative min-h-screen overflow-x-clip transition-colors duration-300"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Top Scroll Progress + Fixed Header Transitioning on Scroll */}
      <LandingHeader
        theme={theme}
        onToggleTheme={onToggleTheme}
        onScrollToSection={handleScrollToSection}
        onNavigateLogin={onNavigateLogin}
        onNavigateRegister={onNavigateRegister}
      />

      {/* Subtle Vertical Editorial Section Indicator (Desktop xl+) */}
      <aside
        aria-label="Section index"
        className="fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 xl:flex flex-col items-end gap-3.5"
      >
        {RAIL_SECTIONS.map((section) => {
          const isActive = activeId === section.id;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => handleScrollToSection(section.id)}
              aria-label={`Jump to ${section.label}`}
              aria-current={isActive ? 'true' : undefined}
              title={section.label}
              className="group flex cursor-pointer items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] rounded-sm py-0.5"
            >
              <span
                className="text-[10px] font-medium tracking-[0.14em] transition-opacity duration-200"
                style={{
                  color: isOnDarkBackdrop ? '#F5D7A0' : 'var(--text-primary)',
                  opacity: isActive ? 0.95 : 0,
                }}
              >
                {section.code}
              </span>
              <span
                aria-hidden="true"
                className="block h-[2px] transition-all duration-300"
                style={{
                  width: isActive ? '22px' : '10px',
                  backgroundColor: isActive
                    ? isOnDarkBackdrop
                      ? '#67C5B5'
                      : 'var(--brand-primary)'
                    : isOnDarkBackdrop
                      ? 'rgba(246, 242, 234, 0.35)'
                      : 'var(--border-strong)',
                }}
              />
            </button>
          );
        })}
      </aside>

      <main>
        <LandingHero
          onScrollToSection={handleScrollToSection}
          onNavigateLogin={onNavigateLogin}
          onNavigateRegister={onNavigateRegister}
        />

        <LandingSections
          activeCapabilityIdx={activeCapabilityIdx}
          onScrollToSection={handleScrollToSection}
          onScrollToCapability={handleScrollToCapability}
          onNavigateLogin={onNavigateLogin}
          onNavigateRegister={onNavigateRegister}
        />
      </main>
    </div>
  );
}
