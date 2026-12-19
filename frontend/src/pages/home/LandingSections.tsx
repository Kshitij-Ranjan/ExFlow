import editorialLedgerImg from '../../assets/landing/editorial-ledger.jpg';
import editorialOwnerStudioImg from '../../assets/landing/editorial-owner-studio.jpg';
import featureAnalyticsImg from '../../assets/landing/feature-analytics.jpg';
import featureObligationsImg from '../../assets/landing/feature-obligations.jpg';
import featureTransactionsImg from '../../assets/landing/feature-transactions.jpg';
import { ArrowRightIcon, ExFlowMark } from '../../components/Icons';

interface LandingSectionsProps {
  readonly activeCapabilityIdx: number;
  readonly onScrollToSection: (sectionId: string) => void;
  readonly onScrollToCapability: (index: number) => void;
  readonly onNavigateLogin: () => void;
  readonly onNavigateRegister: () => void;
}

const CAPABILITIES = [
  {
    index: '01',
    title: 'Transactions',
    plateTitle: 'Plate 01 · Daily Ledger & Receipts',
    plateAlt:
      'Open cream paper ledger notebook with fountain pen and clipped business receipts on a walnut counter',
    image: featureTransactionsImg,
    summary:
      'Record and organize business income and expenses. Track actual financial movements.',
    details: [
      'Direct income and expense ledger scoped cleanly after your opening balance cutoff',
      'Currency-aware minor-unit validation with locked transaction-time exchange rates',
      'Automatic read-only protection on settlement-linked records so balances stay exact',
    ],
  },
  {
    index: '02',
    title: 'Receivables & Payables',
    plateTitle: 'Plate 02 · Settlements & Reversal Audit',
    plateAlt:
      'Two staggered stacks of archival invoice folios tied with olive twine beside a brass paperweight on slate wood',
    image: featureObligationsImg,
    summary:
      'Track outstanding customer payments and supplier obligations. Record partial and full settlements. Maintain a history of reversals.',
    details: [
      'Structured invoices and bills with derived overdue status and settlement progress',
      'Atomic partial or full settlements that post directly to your cash ledger',
      'Immutable audit trail for reversals with mandatory reason notes and opposite entries',
    ],
  },
  {
    index: '03',
    title: 'Expense Analytics',
    plateTitle: 'Plate 03 · Category & Period Comparisons',
    plateAlt:
      'Drafting paper sheets with hand-ruled comparison proportions beside a brass ruler and divider on a deep teal desk',
    image: featureAnalyticsImg,
    summary:
      'Understand spending patterns. Analyze category-wise expenses. Compare financial activity across periods.',
    details: [
      'SQL-aggregated cash movement, category breakdowns, and monthly trends',
      'Reversal-aware net recovery reporting with strict income-minus-expense reconciliation',
      'Flexible presets and custom date spans for disciplined period-over-period review',
    ],
  },
] as const;

const OWNER_PRINCIPLES = [
  {
    code: 'I.',
    heading: 'One authoritative ledger',
    text: 'Opening balances, everyday entries, credit settlements, and period totals operate against the same single source of truth.',
  },
  {
    code: 'II.',
    heading: 'Honest multi-currency math',
    text: 'Original transaction currencies preserve exact historical rates, while unavailable display conversions are surfaced openly instead of guessed.',
  },
  {
    code: 'III.',
    heading: 'Built without noise',
    text: 'Designed for the business owner reviewing position between real operations—clear hierarchy, readable numbers, zero clutter.',
  },
] as const;

export function LandingSections({
  activeCapabilityIdx,
  onScrollToSection,
  onScrollToCapability,
  onNavigateLogin,
  onNavigateRegister,
}: LandingSectionsProps) {
  return (
    <>
      {/* SECTION 1: FINANCIAL CLARITY (Synchronized Image Mask + Line Reveal + Parallax) */}
      <section
        id="financial-clarity"
        data-testid="landing-section-clarity"
        className="mx-auto max-w-[1440px] px-6 py-24 sm:px-10 sm:py-32 lg:px-14"
      >
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6 space-y-8" data-mobile-reveal>
            <div data-clarity-label className="flex items-center gap-3.5">
              <span
                className="text-[11px] font-medium uppercase tracking-[0.2em]"
                style={{ color: 'var(--brand-primary)' }}
              >
                01 — Financial Clarity
              </span>
              <span
                aria-hidden="true"
                className="h-px flex-1 max-w-[72px]"
                style={{ backgroundColor: 'var(--border-strong)' }}
              />
            </div>

            <h2
              className="font-editorial-display text-[clamp(2rem,3.8vw,3.35rem)] font-normal leading-[1.09] tracking-[-0.015em]"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="landing-line-mask">
                <span data-line-reveal className="block">
                  Understand the movement
                </span>
              </span>
              <span className="landing-line-mask">
                <span data-line-reveal className="block">
                  behind{' '}
                  <span className="italic" style={{ color: 'var(--brand-primary)' }}>
                    every number.
                  </span>
                </span>
              </span>
            </h2>

            <div
              className="space-y-5 max-w-[540px] text-[15px] sm:text-base leading-[1.78]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <p data-clarity-stagger>
                Real business clarity rarely comes from crowded dashboards. It starts with knowing
                where your workspace opened, what income actually arrived, what left in operating
                expenses, and how each entry moves your live cash position.
              </p>
              <p data-clarity-stagger>
                ExFlow separates settled cash movement from pending customer and supplier
                obligations while anchoring calculations to a clean opening-balance cutoff—so
                older records stay visible without distorting today’s balance.
              </p>
            </div>

            <div
              data-clarity-stagger
              className="grid grid-cols-1 gap-6 border-t pt-7 sm:grid-cols-2"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="space-y-1.5">
                <p
                  className="text-[11px] font-medium uppercase tracking-[0.16em]"
                  style={{ color: 'var(--income-fg)' }}
                >
                  Opening Cutoff Discipline
                </p>
                <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Entries on or before your opening date remain audited history; only subsequent
                  cash flow updates live position.
                </p>
              </div>
              <div className="space-y-1.5">
                <p
                  className="text-[11px] font-medium uppercase tracking-[0.16em]"
                  style={{ color: 'var(--brand-primary)' }}
                >
                  Exact Decimal Accounting
                </p>
                <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Every amount and transaction-time rate is stored with fixed-precision decimals
                  inside one authoritative base currency.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 lg:col-start-8" data-mobile-reveal>
            <figure className="space-y-3.5">
              <div
                data-clarity-image-mask
                className="overflow-hidden rounded-[2px] border"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <img
                  data-clarity-image
                  src={editorialLedgerImg}
                  alt="Small business owner's hands reviewing printed invoices alongside a stitched ledger notebook and brass pen on a walnut table"
                  className="aspect-[3/4] w-full object-cover will-change-transform"
                  loading="lazy"
                />
              </div>
              <figcaption
                data-clarity-stagger
                className="flex items-center justify-between gap-4 border-t pt-3 text-[12px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <span>Recorded ledger entries &amp; physical invoice verification</span>
                <span className="tabular-nums">Fig. 01</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* Hairline Rule Divider */}
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-14">
        <div className="h-px w-full" style={{ backgroundColor: 'var(--border-subtle)' }} />
      </div>

      {/* SECTION 2: WHAT EXFLOW DOES — Scroll-Linked Pinned Storytelling */}
      <section
        id="capabilities"
        data-testid="landing-section-capabilities"
        className="mx-auto max-w-[1440px] px-6 py-24 sm:px-10 sm:py-32 lg:px-14"
      >
        <div className="mb-16 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end" data-mobile-reveal>
          <div className="lg:col-span-7 space-y-4">
            <span
              data-cap-label
              className="block text-[11px] font-medium uppercase tracking-[0.2em]"
              style={{ color: 'var(--brand-primary)' }}
            >
              02 — What ExFlow Does
            </span>
            <h2
              className="font-editorial-display text-[clamp(2rem,3.6vw,3.15rem)] font-normal leading-[1.1] tracking-[-0.015em]"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="landing-line-mask">
                <span data-line-reveal className="block">
                  Three disciplines, structured
                </span>
              </span>
              <span className="landing-line-mask">
                <span data-line-reveal className="block">
                  for everyday stewardship.
                </span>
              </span>
            </h2>
          </div>

          <p
            data-cap-intro
            className="lg:col-span-4 lg:col-start-9 text-[14px] sm:text-[15px] leading-[1.72]"
            style={{ color: 'var(--text-secondary)' }}
          >
            Each workflow links cleanly to the next—preventing manual duplicate entry while
            preserving every historical change.
          </p>
        </div>

        {/* Two-Column Desktop Scroll Storytelling + Responsive Mobile Inline Flow */}
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left Narrative Progression */}
          <div
            data-capabilities-story-list
            className="lg:col-span-6 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {CAPABILITIES.map((cap, idx) => (
              <article
                key={cap.index}
                data-capability-step={idx}
                data-active={idx === activeCapabilityIdx ? 'true' : 'false'}
                data-testid={`landing-capability-${cap.index}`}
                data-mobile-reveal
                onClick={() => onScrollToCapability(idx)}
                className="cursor-pointer border-b py-10 sm:py-12 lg:min-h-[340px] lg:py-14"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {/* Mobile / Tablet Inline Visual Plate (no sticky/pinning on small screens) */}
                <div
                  className="mb-6 overflow-hidden rounded-[2px] border lg:hidden"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <img
                    src={cap.image}
                    alt={cap.plateAlt}
                    className="aspect-[16/10] w-full object-cover"
                    loading="lazy"
                  />
                </div>

                <div className="mb-5 flex items-center justify-between gap-4">
                  <div className="flex items-baseline gap-3">
                    <span
                      className="font-editorial-display text-2xl italic"
                      style={{ color: 'var(--brand-primary)' }}
                    >
                      {cap.index}
                    </span>
                    <span
                      aria-hidden="true"
                      className="h-px transition-all duration-300"
                      style={{
                        width: idx === activeCapabilityIdx ? '36px' : '20px',
                        backgroundColor: 'var(--border-strong)',
                      }}
                    />
                  </div>

                  <span
                    className="text-[11px] uppercase tracking-[0.16em]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {cap.plateTitle.split(' · ')[1]}
                  </span>
                </div>

                <h3
                  className="font-editorial-display text-[1.75rem] sm:text-[2.1rem] font-normal leading-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {cap.title}
                </h3>

                <p
                  className="mt-3 text-[15px] sm:text-base leading-[1.72]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {cap.summary}
                </p>

                <ul
                  className="mt-6 space-y-2.5 border-l pl-5 text-[13.5px] leading-relaxed"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {cap.details.map((detail) => (
                    <li key={detail} className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: 'var(--accent-positive)' }}
                      />
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          {/* Right Pinned Visual Composition (Desktop Only, Releases Cleanly at Section End) */}
          <div className="hidden lg:block lg:col-span-5 lg:col-start-8">
            <div
              data-capabilities-pin-stage
              data-testid="capabilities-story-stage"
              className="will-change-transform"
            >
              <div
                className="relative overflow-hidden rounded-[2px] border"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="relative aspect-[3/4] max-h-[580px] w-full">
                  {CAPABILITIES.map((cap, idx) => (
                    <div
                      key={cap.index}
                      data-capability-plate={idx}
                      data-active={idx === activeCapabilityIdx ? 'true' : 'false'}
                      className="absolute inset-0 will-change-transform"
                    >
                      <img
                        src={cap.image}
                        alt={cap.plateAlt}
                        className="h-full w-full object-cover will-change-transform"
                        loading="lazy"
                      />
                    </div>
                  ))}

                  {/* Subtle architectural bottom edge gradient for plate legibility */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
                    style={{
                      background:
                        'linear-gradient(to top, rgba(6, 26, 34, 0.55) 0%, transparent 100%)',
                    }}
                  />
                </div>
              </div>

              {/* Synchronized Plate Caption + Discrete Chapter Step Selector */}
              <div
                className="mt-3.5 flex items-center justify-between gap-4 border-t pt-3"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="relative h-5 flex-1 overflow-hidden text-[12px]">
                  {CAPABILITIES.map((cap, idx) => (
                    <span
                      key={cap.index}
                      data-capability-caption={idx}
                      className="absolute inset-0 flex items-center truncate"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {cap.plateTitle}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2" aria-label="Capability plate selector">
                  {CAPABILITIES.map((cap, idx) => {
                    const isCurrent = idx === activeCapabilityIdx;
                    return (
                      <button
                        key={cap.index}
                        type="button"
                        onClick={() => onScrollToCapability(idx)}
                        aria-label={`Jump to ${cap.title}`}
                        className="cursor-pointer px-1 py-0.5 text-[11px] tabular-nums transition-opacity"
                        style={{
                          color: isCurrent ? 'var(--brand-primary)' : 'var(--text-muted)',
                          opacity: isCurrent ? 1 : 0.55,
                          fontWeight: isCurrent ? 600 : 400,
                        }}
                      >
                        {cap.index}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: DESIGNED FOR BUSINESS OWNERS (Synchronized Mask + Parallax) */}
      <section
        id="designed-for-owners"
        data-testid="landing-section-owners"
        className="mx-auto max-w-[1440px] px-6 py-20 sm:px-10 sm:py-28 lg:px-14"
      >
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7" data-mobile-reveal>
            <figure className="space-y-3.5">
              <div
                data-owners-image-mask
                className="overflow-hidden rounded-[2px] border"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <img
                  data-owners-image
                  src={editorialOwnerStudioImg}
                  alt="Independent shop and roastery owner reviewing business records behind a timber counter in morning light"
                  className="aspect-[16/10] w-full object-cover object-top will-change-transform"
                  loading="lazy"
                />
              </div>
              <figcaption
                data-owners-stagger
                className="flex items-center justify-between gap-4 border-t pt-3 text-[12px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <span>Morning record check before service</span>
                <span className="tabular-nums">Fig. 02</span>
              </figcaption>
            </figure>
          </div>

          <div className="lg:col-span-5 space-y-8 lg:pt-2" data-mobile-reveal>
            <div className="space-y-4">
              <span
                data-owners-label
                className="block text-[11px] font-medium uppercase tracking-[0.2em]"
                style={{ color: 'var(--income-fg)' }}
              >
                03 — Designed for Business Owners
              </span>
              <h2
                className="font-editorial-display text-[clamp(1.9rem,3.2vw,2.75rem)] font-normal leading-[1.12] tracking-[-0.015em]"
                style={{ color: 'var(--text-primary)' }}
              >
                <span className="landing-line-mask">
                  <span data-line-reveal className="block">
                    Built for the person running
                  </span>
                </span>
                <span className="landing-line-mask">
                  <span data-line-reveal className="block">
                    the business, not a back office.
                  </span>
                </span>
              </h2>
              <p
                data-owners-stagger
                className="text-[14.5px] sm:text-[15.5px] leading-[1.76]"
                style={{ color: 'var(--text-secondary)' }}
              >
                Keeping financial records in scattered spreadsheets breaks down the moment invoices,
                partial payments, or foreign supplier bills enter the picture. ExFlow brings every
                record into one calm workspace—structured enough to trust, straightforward enough to
                open every morning.
              </p>
            </div>

            <div
              data-owners-stagger
              className="space-y-5 border-t pt-6"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {OWNER_PRINCIPLES.map((principle) => (
                <div key={principle.code} className="grid grid-cols-12 gap-3">
                  <span
                    className="col-span-2 font-editorial-display text-sm italic"
                    style={{ color: 'var(--brand-primary)' }}
                  >
                    {principle.code}
                  </span>
                  <div className="col-span-10 space-y-1">
                    <h3
                      className="text-[14px] font-medium"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {principle.heading}
                    </h3>
                    <p
                      className="text-[13px] leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {principle.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: FINAL CTA */}
      <section
        id="final-cta"
        data-testid="landing-section-final-cta"
        className="relative overflow-hidden bg-[#082631] px-6 py-24 text-[#F6F2EA] sm:px-10 sm:py-32 lg:px-14"
      >
        <div
          data-final-glow
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse 70% 80% at 82% 20%, rgba(103, 197, 181, 0.14) 0%, transparent 60%), radial-gradient(ellipse 60% 70% at 15% 85%, rgba(245, 215, 160, 0.08) 0%, transparent 62%)',
          }}
        />

        <div className="relative z-10 mx-auto max-w-[1440px]" data-mobile-reveal>
          <div className="grid grid-cols-1 items-end gap-10 border-t border-white/14 pt-12 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-5">
              <span
                data-final-stagger
                className="block text-[11px] font-medium uppercase tracking-[0.2em] text-[#67C5B5]"
              >
                04 — Workspace Access
              </span>
              <h2 className="font-editorial-display text-[clamp(2.25rem,4.4vw,4rem)] font-normal leading-[1.06] tracking-[-0.02em] text-[#F6F2EA]">
                <span className="landing-line-mask">
                  <span data-line-reveal className="block">
                    Bring your business finances
                  </span>
                </span>
                <span className="landing-line-mask">
                  <span data-line-reveal className="block italic text-[#F5D7A0]">
                    into focus.
                  </span>
                </span>
              </h2>
              <p
                data-final-stagger
                className="max-w-[500px] text-[15px] leading-[1.72] text-[#D7E6E2]/80"
              >
                Set up your workspace, establish your opening balance, and manage cash flow,
                receivables, and expenses with full audit clarity.
              </p>
            </div>

            <div
              data-final-stagger
              className="lg:col-span-4 flex flex-wrap items-center gap-4 lg:justify-end"
            >
              <button
                type="button"
                onClick={onNavigateRegister}
                data-testid="home-final-register-btn"
                className="landing-cta-primary group inline-flex cursor-pointer items-center gap-2.5 rounded-[4px] bg-[#F5D7A0] px-6 py-3 text-[13px] font-semibold tracking-[0.04em] text-[#082631] hover:bg-[#f8e1b8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D7A0]"
              >
                <span>Get Started</span>
                <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={onNavigateLogin}
                data-testid="home-final-login-btn"
                className="landing-cta-outline cursor-pointer rounded-[4px] border border-white/25 px-5 py-3 text-[13px] font-medium tracking-[0.03em] text-[#F6F2EA] hover:border-[#67C5B5] hover:text-[#67C5B5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#67C5B5]"
              >
                Login
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* MINIMAL FOOTER */}
      <footer
        data-testid="landing-footer"
        className="bg-[#061C24] px-6 py-10 text-[#C8DCD7]/80 sm:px-10 lg:px-14 border-t border-white/10"
      >
        <div className="mx-auto flex max-w-[1440px] flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <ExFlowMark className="h-5 w-5 text-[#67C5B5]" />
            <span className="text-[13px] font-medium tracking-[0.06em] uppercase text-[#F6F2EA]">
              ExFlow
            </span>
            <span aria-hidden="true" className="text-white/25">·</span>
            <span className="text-[12px] text-[#C8DCD7]/65">
              Financial Tracking &amp; Cash-Flow Ledger
            </span>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-6 text-[12.5px]"
          >
            <a
              href="#financial-clarity"
              onClick={(event) => {
                event.preventDefault();
                onScrollToSection('financial-clarity');
              }}
              className="landing-nav-link hover:text-[#F6F2EA]"
            >
              Platform
            </a>
            <a
              href="#capabilities"
              onClick={(event) => {
                event.preventDefault();
                onScrollToSection('capabilities');
              }}
              className="landing-nav-link hover:text-[#F6F2EA]"
            >
              Features
            </a>
            <a
              href="#designed-for-owners"
              onClick={(event) => {
                event.preventDefault();
                onScrollToSection('designed-for-owners');
              }}
              className="landing-nav-link hover:text-[#F6F2EA]"
            >
              About
            </a>
            <button
              type="button"
              onClick={onNavigateLogin}
              className="landing-nav-link cursor-pointer hover:text-[#F5D7A0]"
            >
              Login
            </button>
            <button
              type="button"
              onClick={onNavigateRegister}
              className="landing-nav-link cursor-pointer text-[#F5D7A0] hover:text-[#F6F2EA]"
            >
              Get Started
            </button>
          </nav>

          <p className="text-[11.5px] text-[#C8DCD7]/55">
            &copy; {new Date().getFullYear()} ExFlow
          </p>
        </div>
      </footer>
    </>
  );
}
