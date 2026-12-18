import type { ThemeMode } from '../../types/dashboard';
import { AuthShellLayout } from '../../components/AuthShellLayout';
import { ArrowRightIcon, CheckCircleIcon } from '../../components/Icons';

interface HomePageProps {
  readonly theme: ThemeMode;
  readonly onToggleTheme: () => void;
  readonly onNavigateLogin: () => void;
  readonly onNavigateRegister: () => void;
}

const HIGHLIGHTS = [
  {
    title: 'Clear Opening-Balance Accounting',
    description:
      'Set your signed opening balance and effective cutoff date once so historical records never distort your true live balance.',
  },
  {
    title: 'Multi-Currency Clarity',
    description:
      'Record foreign-currency receipts and bills with exact transaction-time rates while keeping your business base currency authoritative.',
  },
  {
    title: 'Built for Small Business Owners',
    description:
      'Designed around clarity and everyday readability without accounting jargon or cluttered spreadsheets.',
  },
];

export function HomePage({
  theme,
  onToggleTheme,
  onNavigateLogin,
  onNavigateRegister,
}: HomePageProps) {
  return (
    <AuthShellLayout
      theme={theme}
      onToggleTheme={onToggleTheme}
      maxWidthClass="max-w-[780px]"
      headerActions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onNavigateLogin}
            data-testid="home-header-login-btn"
            className="glass-control px-3.5 py-1.5 text-xs sm:text-sm font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            style={{ color: 'var(--text-primary)' }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={onNavigateRegister}
            data-testid="home-header-register-btn"
            className="glass-cta px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            style={{ backgroundColor: 'var(--brand-cta)' }}
          >
            Create Account
          </button>
        </div>
      }
    >
      <div className="space-y-12 py-4">
        <section className="space-y-6">
          <span
            className="inline-flex items-center rounded-[10px] px-3 py-1 text-xs font-medium"
            style={{
              backgroundColor: 'var(--accent-positive-soft)',
              color: 'var(--income-fg)',
            }}
          >
            Expense-Flow · Small Business Ledger
          </span>

          <h1 className="font-editorial-script font-normal tracking-normal overflow-visible">
            <span
              className="block text-[clamp(42px,5.8vw,74px)] leading-[1.08]"
              style={{ color: 'var(--text-secondary)' }}
            >
              Calm clarity for
            </span>
            <span
              className="mt-1 block text-[clamp(56px,7.8vw,96px)] leading-[1.02]"
              style={{ color: 'var(--text-primary)' }}
            >
              your business.
            </span>
          </h1>

          <p
            className="max-w-[560px] text-sm sm:text-base leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            Track income, expenses, and multi-currency cash flow in one composed workspace built for independent business owners.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onNavigateRegister}
              data-testid="home-cta-register-btn"
              className="glass-cta inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              <span>Get Started</span>
              <ArrowRightIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onNavigateLogin}
              data-testid="home-cta-login-btn"
              className="glass-control inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              style={{ color: 'var(--text-primary)' }}
            >
              <span>Sign In to Workspace</span>
            </button>
          </div>
        </section>

        <div
          aria-hidden="true"
          className="h-px w-full"
          style={{ background: 'var(--editorial-rule)' }}
        />

        <section
          aria-label="Key capabilities"
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          {HIGHLIGHTS.map((item) => (
            <article key={item.title} className="glass-secondary p-5 space-y-2.5">
              <div className="flex items-center gap-2">
                <CheckCircleIcon
                  className="h-4 w-4 shrink-0"
                  style={{ color: 'var(--accent-positive)' }}
                />
                <h2
                  className="text-sm font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.title}
                </h2>
              </div>
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {item.description}
              </p>
            </article>
          ))}
        </section>
      </div>
    </AuthShellLayout>
  );
}
