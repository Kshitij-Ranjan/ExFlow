import heroWorkspaceImg from '../../assets/landing/hero-workspace.jpg';
import { ArrowRightIcon } from '../../components/Icons';

interface LandingHeroProps {
  readonly onScrollToSection: (sectionId: string) => void;
  readonly onNavigateLogin: () => void;
  readonly onNavigateRegister: () => void;
}

export function LandingHero({
  onScrollToSection,
  onNavigateLogin,
  onNavigateRegister,
}: LandingHeroProps) {
  return (
    <section
      id="hero"
      data-testid="landing-hero"
      className="relative flex min-h-[92vh] sm:min-h-screen w-full flex-col justify-between overflow-hidden bg-[#061C24] text-[#F6F2EA]"
    >
      {/* Full-Bleed Architectural Photograph with GSAP Scrubbed Parallax & Scale */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          data-hero-media
          className="h-full w-full will-change-transform"
        >
          <img
            src={heroWorkspaceImg}
            alt=""
            className="h-full w-full object-cover object-[64%_center] sm:object-center"
            loading="eager"
            decoding="sync"
          />
        </div>

        {/* Deep Teal / Seafoam Film Color Grading Overlay */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(125deg, rgba(8, 39, 49, 0.56) 0%, rgba(22, 78, 99, 0.28) 52%, rgba(6, 28, 36, 0.54) 100%)',
          }}
        />

        {/* Editorial Scrim for Lower & Top Typography Readability */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, rgba(5, 22, 28, 0.94) 0%, rgba(6, 29, 37, 0.72) 30%, rgba(8, 36, 46, 0.18) 64%, rgba(5, 21, 27, 0.58) 100%)',
          }}
        />

        {/* Subtle Vignette + Scroll Exit Veil */}
        <div
          data-hero-exit-scrim
          className="absolute inset-0 opacity-50"
          style={{
            background:
              'radial-gradient(ellipse 88% 78% at 50% 48%, rgba(5, 22, 28, 0.16) 44%, rgba(4, 17, 22, 0.78) 100%)',
          }}
        />
      </div>

      {/* Top Spacer preserving Fixed Header Breathing Room */}
      <div aria-hidden="true" className="h-20" />

      {/* Asymmetric Lower-Third Editorial Composition */}
      <div className="relative z-20 mx-auto mt-auto w-full max-w-[1440px] px-6 pb-10 pt-20 sm:px-10 sm:pb-14 lg:px-14 lg:pb-16">
        <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Lower-Left Headline (Scroll Exit Wrapper Separate from Line Reveal) */}
          <div data-hero-headline-exit className="lg:col-span-7 will-change-transform">
            <div data-hero-eyebrow className="mb-5 flex items-center gap-3.5">
              <span aria-hidden="true" className="h-px w-8 bg-[#67C5B5]/75" />
              <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#67C5B5]">
                Expense-Flow · Small Business Ledger
              </span>
            </div>

            <h1
              data-testid="landing-hero-headline"
              className="font-editorial-display text-[clamp(2.65rem,5.4vw,4.95rem)] font-normal leading-[1.03] tracking-[-0.02em] text-[#F6F2EA]"
            >
              <span className="landing-line-mask">
                <span data-hero-line className="block">
                  Clarity in every
                </span>
              </span>
              <span className="landing-line-mask">
                <span data-hero-line className="block italic text-[#F5D7A0]">
                  business decision.
                </span>
              </span>
            </h1>
          </div>

          {/* Lower-Right Supporting Copy + Restrained CTAs (Separate Scroll Rate) */}
          <div
            data-hero-support-exit
            className="lg:col-span-5 lg:pb-1.5 lg:pl-6 xl:pl-12 will-change-transform"
          >
            <div data-hero-support className="border-l border-[#67C5B5]/35 pl-5 sm:pl-6">
              <p className="text-[15px] font-medium leading-relaxed text-[#F6F2EA]">
                Your business finances, brought into focus.
              </p>
              <p className="mt-2.5 max-w-[430px] text-[14px] sm:text-[15px] font-normal leading-[1.7] text-[#D7E6E2]/85">
                Track transactions, manage receivables and payables, and understand where your
                money moves. All in one clear workspace.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5 sm:gap-4">
                <a
                  href="#financial-clarity"
                  onClick={(event) => {
                    event.preventDefault();
                    onScrollToSection('financial-clarity');
                  }}
                  data-testid="landing-hero-explore-btn"
                  className="landing-cta-primary group inline-flex items-center gap-2.5 rounded-[4px] border border-[#67C5B5]/50 bg-[#164E63]/75 px-5 py-2.5 text-[13px] font-medium tracking-[0.03em] text-[#F6F2EA] backdrop-blur-sm hover:border-[#67C5B5] hover:bg-[#164E63] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#67C5B5]"
                >
                  <span>Explore ExFlow</span>
                  <ArrowRightIcon className="h-3.5 w-3.5 text-[#67C5B5] transition-transform duration-300 group-hover:translate-x-0.5" />
                </a>

                <button
                  type="button"
                  onClick={onNavigateRegister}
                  data-testid="home-cta-register-btn"
                  className="landing-cta-outline cursor-pointer rounded-[4px] border border-[#F5D7A0]/55 bg-transparent px-5 py-2.5 text-[13px] font-medium tracking-[0.03em] text-[#F5D7A0] hover:bg-[#F5D7A0] hover:text-[#08242E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D7A0]"
                >
                  Get Started
                </button>

                <button
                  type="button"
                  onClick={onNavigateLogin}
                  data-testid="home-cta-login-btn"
                  className="landing-nav-link cursor-pointer px-1 py-1 text-[13px] font-normal tracking-[0.03em] text-[#D7E6E2]/80 hover:text-[#F6F2EA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#67C5B5]"
                >
                  Sign In
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Architectural Baseline + Minimal Scroll Indicator */}
        <div data-hero-baseline-exit className="will-change-transform">
          <div
            data-hero-baseline
            className="mt-10 flex items-center justify-between border-t border-white/12 pt-5 text-[11px] uppercase tracking-[0.18em] text-[#C8DCD7]/65 sm:mt-12"
          >
            <span>Base-Currency Authoritative</span>

            <a
              href="#financial-clarity"
              onClick={(event) => {
                event.preventDefault();
                onScrollToSection('financial-clarity');
              }}
              aria-label="Scroll to Financial Clarity"
              className="group inline-flex items-center gap-3 text-[#DCEAE6]/75 hover:text-[#F5D7A0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#67C5B5]"
            >
              <span>Scroll</span>
              <span aria-hidden="true" className="relative block h-6 w-px bg-white/20 overflow-hidden">
                <span className="landing-scroll-line absolute inset-0 bg-[#67C5B5]" />
              </span>
            </a>

            <span className="hidden sm:inline">01 — 04</span>
          </div>
        </div>
      </div>
    </section>
  );
}
