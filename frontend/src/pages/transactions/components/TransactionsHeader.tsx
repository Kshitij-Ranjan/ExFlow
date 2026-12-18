import { PlusIcon } from '../../../components/Icons';

interface TransactionsHeaderProps {
  totalFilteredCount: number;
  totalWorkspaceCount: number;
  hasActiveFilters: boolean;
  onAddTransaction: () => void;
}

export function TransactionsHeader({
  totalFilteredCount,
  totalWorkspaceCount,
  hasActiveFilters,
  onAddTransaction,
}: TransactionsHeaderProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1
            className="text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Transactions
          </h1>
          <span
            data-testid="transactions-count-badge"
            className="rounded-full border px-2.5 py-0.5 text-xs font-medium tabular-nums"
            style={{
              backgroundColor: 'var(--glass-secondary-bg)',
              borderColor: 'var(--glass-secondary-border)',
              color: 'var(--text-secondary)',
            }}
          >
            {hasActiveFilters
              ? `${totalFilteredCount} matching · ${totalWorkspaceCount} total`
              : `${totalWorkspaceCount} ${totalWorkspaceCount === 1 ? 'record' : 'records'}`}
          </span>
        </div>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Track and manage your business income and expenses.
        </p>
      </div>

      <div className="shrink-0">
        <button
          type="button"
          onClick={onAddTransaction}
          data-testid="transactions-add-btn"
          className="glass-cta inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--brand-primary)] cursor-pointer"
          style={{ backgroundColor: 'var(--brand-cta)' }}
        >
          <PlusIcon className="h-4 w-4" />
          <span>Add Transaction</span>
        </button>
      </div>
    </header>
  );
}
