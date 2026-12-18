import { PlusIcon } from '../../../components/Icons';

function getTimeGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getFormattedToday(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

interface WelcomeSectionProps {
  ownerName: string;
  businessName: string;
  onAddTransaction: () => void;
}

export function WelcomeSection({
  ownerName,
  businessName,
  onAddTransaction,
}: WelcomeSectionProps) {
  const now = new Date();
  const firstName = ownerName.trim().split(/\s+/)[0] || ownerName;
  const greeting = getTimeGreeting(now);
  const formattedToday = getFormattedToday(now);

  return (
    <section aria-label="Welcome overview" className="space-y-10">
      <div>
        <div
          className="flex flex-wrap items-center gap-2.5 text-xs font-medium tracking-wide"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span data-testid="dashboard-business-name">{businessName}</span>
          <span
            aria-hidden="true"
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-positive)' }}
          />
          <span className="tabular-nums">{formattedToday}</span>
        </div>

        {/* Two-line expressive script greeting (~60% larger, 1 : 1.5 ratio) */}
        <h1 className="mt-6 font-editorial-script font-normal tracking-normal overflow-visible">
          <span
            data-testid="greeting-line-1"
            className="block text-[clamp(44px,6.2vw,84px)] leading-[1.12]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {greeting},
          </span>
          <span
            data-testid="greeting-line-2"
            className="mt-2 block text-[clamp(66px,9.3vw,126px)] leading-[1.04]"
            style={{ color: 'var(--text-primary)' }}
          >
            {firstName}.
          </span>
        </h1>

        <p
          className="mt-7 text-sm sm:text-[15px] leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          Here&apos;s an overview of your business today.
        </p>

        <div className="mt-7">
          <button
            type="button"
            onClick={onAddTransaction}
            data-testid="dashboard-add-tx-btn"
            className="glass-cta inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
            style={{ backgroundColor: 'var(--brand-cta)' }}
          >
            <PlusIcon className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="h-px w-full"
        style={{ background: 'var(--editorial-rule)' }}
      />
    </section>
  );
}
