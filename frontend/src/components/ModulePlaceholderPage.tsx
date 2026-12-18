import type { NavigationRoute } from '../types/dashboard';

const MODULE_META: Record<
  Exclude<NavigationRoute, 'dashboard' | 'settings' | 'analytics'>,
  { title: string; description: string }
> = {
  transactions: {
    title: 'Transactions',
    description:
      'Income and expense records, transaction search, filtering, sorting, and foreign-currency management belong in this module.',
  },
  'receivables-payables': {
    title: 'Receivables & Payables',
    description:
      'Outstanding customer receivables, supplier payables, due dates, and payment tracking belong in this module.',
  },
};

interface ModulePlaceholderPageProps {
  route: Exclude<NavigationRoute, 'dashboard' | 'settings' | 'analytics'>;
  onReturnToDashboard: () => void;
}

export function ModulePlaceholderPage({
  route,
  onReturnToDashboard,
}: ModulePlaceholderPageProps) {
  const meta = MODULE_META[route];

  return (
    <section
      className="glass-primary mx-auto max-w-[680px] p-6 sm:p-8"
    >
      <span
        className="inline-flex rounded-[10px] px-2.5 py-1 text-xs font-medium"
        style={{
          backgroundColor: 'var(--accent-positive-soft)',
          color: 'var(--income-fg)',
        }}
      >
        Preview Placeholder — Not Yet Implemented
      </span>

      <h1
        className="mt-4 text-2xl font-semibold tracking-tight"
        style={{ color: 'var(--text-primary)' }}
      >
        {meta.title}
      </h1>

      <p
        className="mt-2 max-w-2xl text-sm leading-relaxed"
        style={{ color: 'var(--text-secondary)' }}
      >
        {meta.description}
      </p>

      <div className="mt-6">
        <button
          type="button"
          onClick={onReturnToDashboard}
          className="glass-cta rounded-lg px-4 py-2 text-sm font-medium text-white cursor-pointer"
          style={{ backgroundColor: 'var(--brand-cta)' }}
        >
          Return to Dashboard
        </button>
      </div>
    </section>
  );
}
