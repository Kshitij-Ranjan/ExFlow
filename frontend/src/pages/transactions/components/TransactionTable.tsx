import type { CurrencyCode } from '../../../types/dashboard';
import type { LedgerTransaction } from '../../../types/transactions';
import { formatMoney, formatShortDate, resolveDisplayAmount } from '../../../utils/currency';
import {
  AlertCircleIcon,
  EditIcon,
  EyeIcon,
  InfoIcon,
  LinkIcon,
  PlusIcon,
  TrashIcon,
} from '../../../components/Icons';

interface TransactionTableProps {
  items: LedgerTransaction[];
  displayCurrency: CurrencyCode;
  baseCurrency: CurrencyCode;
  loading: boolean;
  error: string | null;
  hasActiveFilters: boolean;
  totalWorkspaceCount: number;
  onInspect: (tx: LedgerTransaction) => void;
  onEdit: (tx: LedgerTransaction) => void;
  onDelete: (tx: LedgerTransaction) => void;
  onRetry: () => void;
  onClearFilters: () => void;
  onAddTransaction: () => void;
}

export function TransactionTable({
  items,
  displayCurrency,
  baseCurrency,
  loading,
  error,
  hasActiveFilters,
  totalWorkspaceCount,
  onInspect,
  onEdit,
  onDelete,
  onRetry,
  onClearFilters,
  onAddTransaction,
}: TransactionTableProps) {
  const displayUnavailable = displayCurrency !== baseCurrency &&
    resolveDisplayAmount('0.00', baseCurrency, displayCurrency).status === 'unavailable';

  if (error) {
    return (
      <section
        aria-live="polite"
        data-testid="transactions-error-state"
        className="glass-primary p-8 text-center space-y-4"
      >
        <div
          className="mx-auto flex h-11 w-11 items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--expense-bg)', color: 'var(--expense-fg)' }}
        >
          <AlertCircleIcon className="h-5 w-5" />
        </div>
        <div className="space-y-1 max-w-md mx-auto">
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            Unable to load transactions
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {error}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="glass-control px-4 py-2 text-xs font-medium cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            Retry
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="glass-cta px-4 py-2 text-xs font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              Reset Filters
            </button>
          )}
        </div>
      </section>
    );
  }

  if (loading && items.length === 0) {
    return (
      <section
        aria-label="Loading transactions"
        data-testid="transactions-loading-state"
        className="glass-primary p-5 space-y-3"
      >
        {[0, 1, 2, 3, 4].map((row) => (
          <div
            key={row}
            className="h-12 w-full animate-pulse rounded-[12px]"
            style={{ backgroundColor: 'var(--bg-hover)' }}
          />
        ))}
      </section>
    );
  }

  if (!loading && items.length === 0) {
    return (
      <section
        data-testid="transactions-empty-state"
        className="glass-primary px-6 py-12 text-center space-y-4"
      >
        <div className="space-y-1.5 max-w-md mx-auto">
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            {totalWorkspaceCount === 0
              ? 'No transactions recorded yet'
              : 'No transactions match these filters'}
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {totalWorkspaceCount === 0
              ? 'Record your first income or expense entry to start building your ledger.'
              : 'Try broadening your search, changing the category, or switching to a wider date range.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="glass-control px-4 py-2 text-xs font-medium cursor-pointer"
              style={{ color: 'var(--brand-primary)' }}
            >
              Clear Filters
            </button>
          )}
          <button
            type="button"
            onClick={onAddTransaction}
            className="glass-cta inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white cursor-pointer"
            style={{ backgroundColor: 'var(--brand-cta)' }}
          >
            <PlusIcon className="h-3.5 w-3.5" />
            <span>Add Transaction</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Transactions ledger table"
      className="glass-primary overflow-hidden hidden md:block"
    >
      {displayUnavailable && (
        <div
          data-testid="ledger-currency-unavailable-banner"
          className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5 text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--glass-secondary-bg)',
            color: 'var(--text-secondary)',
          }}
        >
          <span className="inline-flex items-center gap-1.5">
            <InfoIcon className="h-3.5 w-3.5 shrink-0" />
            <span>
              Display conversion into <strong style={{ color: 'var(--text-primary)' }}>{displayCurrency}</strong> is unavailable in V1 — ledger amounts reflect stored <strong style={{ color: 'var(--text-primary)' }}>{baseCurrency}</strong>.
            </span>
          </span>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Authoritative base currency
          </span>
        </div>
      )}

      <div className="overflow-x-auto exflow-scroll">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr
              className="border-b text-[11px] font-semibold uppercase tracking-[0.07em]"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <th scope="col" className="py-3.5 pl-5 pr-3">Description</th>
              <th scope="col" className="py-3.5 px-3">Category</th>
              <th scope="col" className="py-3.5 px-3 whitespace-nowrap">Date</th>
              <th scope="col" className="py-3.5 px-3 whitespace-nowrap">Type</th>
              <th scope="col" className="py-3.5 px-3 text-right whitespace-nowrap">Original</th>
              <th scope="col" className="py-3.5 px-3 text-right whitespace-nowrap">
                {displayUnavailable ? `Amount (${baseCurrency})` : `Amount (${displayCurrency})`}
              </th>
              <th scope="col" className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {items.map((tx) => {
              const isIncome = tx.type === 'INCOME';
              const isForeign = tx.originalCurrency !== tx.baseCurrency;
              const isReadOnly = tx.isPaymentLinked || tx.originType !== 'DIRECT';
              const display =
                tx.displayAmount && displayCurrency !== tx.baseCurrency
                  ? {
                      status: 'converted' as const,
                      effectiveCurrency: displayCurrency,
                      amount: tx.displayAmount,
                      baseAmount: tx.amountBase,
                    }
                  : resolveDisplayAmount(tx.amountBase, tx.baseCurrency, displayCurrency);

              return (
                <tr
                  key={tx.id}
                  data-testid={`tx-row-${tx.id}`}
                  className="group transition-colors hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <td className="py-3.5 pl-5 pr-3 max-w-[280px]">
                    <button
                      type="button"
                      onClick={() => onInspect(tx)}
                      className="text-left focus:outline-none focus-visible:underline cursor-pointer"
                    >
                      <span
                        className="block text-sm font-medium leading-snug group-hover:underline"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {tx.description}
                      </span>
                    </button>
                    {(isReadOnly || tx.historicalBeforeOpeningBalance) && (
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {isReadOnly && (
                          <span
                            data-testid={`tx-linked-badge-${tx.id}`}
                            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
                            style={{
                              borderColor: 'var(--border-strong)',
                              backgroundColor: 'var(--brand-soft)',
                              color: 'var(--brand-primary)',
                            }}
                            title="Generated from Receivable/Payable payment — read-only in ledger"
                          >
                            <LinkIcon className="h-3 w-3" />
                            <span>
                              Payment-Linked ·{' '}
                              {tx.originType === 'RECEIVABLE_PAYMENT'
                                ? 'Receivable'
                                : tx.originType === 'PAYABLE_PAYMENT'
                                  ? 'Payable'
                                  : tx.originType === 'RECEIVABLE_REVERSAL'
                                    ? 'Receivable Reversal'
                                    : tx.originType === 'PAYABLE_REVERSAL'
                                      ? 'Payable Reversal'
                                      : 'Obligation'}
                            </span>
                          </span>
                        )}
                        {tx.historicalBeforeOpeningBalance && (
                          <span
                            data-testid={`tx-historical-badge-${tx.id}`}
                            className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-input)',
                              color: 'var(--text-muted)',
                            }}
                            title="Dated on or before opening balance effective date; excluded from current balance and summary totals"
                          >
                            Pre-Opening · Excluded from Balance
                          </span>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="py-3.5 px-3 text-xs whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {tx.categoryName}
                  </td>

                  <td className="py-3.5 px-3 text-xs tabular-nums whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {formatShortDate(tx.date)}
                  </td>

                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: isIncome ? 'var(--income-bg)' : 'var(--expense-bg)',
                        color: isIncome ? 'var(--income-fg)' : 'var(--expense-fg)',
                      }}
                    >
                      {isIncome ? 'Income' : 'Expense'}
                    </span>
                  </td>

                  <td className="py-3.5 px-3 text-right text-xs tabular-nums whitespace-nowrap">
                    {isForeign ? (
                      <div>
                        <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                          {formatMoney(tx.originalAmount, tx.originalCurrency)}
                        </span>
                        <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {tx.originalCurrency} @ {tx.exchangeRateToBase}
                        </span>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>Same as base</span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                    <span
                      className="text-sm font-semibold"
                      style={{ color: isIncome ? 'var(--income-fg)' : 'var(--expense-fg)' }}
                    >
                      {isIncome ? '+' : '-'}
                      {formatMoney(display.amount, display.effectiveCurrency)}
                    </span>
                    {display.status === 'converted' && (
                      <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Base: {formatMoney(display.baseAmount, tx.baseCurrency)}
                      </span>
                    )}
                    {display.status === 'unavailable' && (
                      <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Base {tx.baseCurrency}
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onInspect(tx)}
                        aria-label={`View details for ${tx.description}`}
                        title="View details"
                        data-testid={`tx-view-${tx.id}`}
                        className="rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-input)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <EyeIcon className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onEdit(tx)}
                        disabled={isReadOnly}
                        aria-label={
                          isReadOnly
                            ? `Editing disabled for payment-linked record ${tx.description}`
                            : `Edit ${tx.description}`
                        }
                        title={
                          isReadOnly
                            ? 'Protected: manage via linked Receivable/Payable'
                            : 'Edit transaction'
                        }
                        data-testid={`tx-edit-${tx.id}`}
                        className="rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-input)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <EditIcon className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDelete(tx)}
                        disabled={isReadOnly}
                        aria-label={
                          isReadOnly
                            ? `Deletion disabled for payment-linked record ${tx.description}`
                            : `Delete ${tx.description}`
                        }
                        title={
                          isReadOnly
                            ? 'Protected: manage via linked Receivable/Payable'
                            : 'Delete transaction'
                        }
                        data-testid={`tx-delete-${tx.id}`}
                        className="rounded-lg p-1.5 transition-colors hover:bg-[var(--expense-bg)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                        style={{ color: 'var(--expense-fg)' }}
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
