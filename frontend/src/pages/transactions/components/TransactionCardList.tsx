import type { CurrencyCode } from '../../../types/dashboard';
import type { LedgerTransaction } from '../../../types/transactions';
import { formatMoney, formatShortDate, resolveDisplayAmount } from '../../../utils/currency';
import { EditIcon, EyeIcon, InfoIcon, LinkIcon, TrashIcon } from '../../../components/Icons';

interface TransactionCardListProps {
  items: LedgerTransaction[];
  displayCurrency: CurrencyCode;
  baseCurrency: CurrencyCode;
  onInspect: (tx: LedgerTransaction) => void;
  onEdit: (tx: LedgerTransaction) => void;
  onDelete: (tx: LedgerTransaction) => void;
}

export function TransactionCardList({
  items,
  displayCurrency,
  baseCurrency,
  onInspect,
  onEdit,
  onDelete,
}: TransactionCardListProps) {
  if (items.length === 0) {
    return null;
  }

  const displayUnavailable =
    displayCurrency !== baseCurrency &&
    resolveDisplayAmount('0.00', baseCurrency, displayCurrency).status === 'unavailable';

  return (
    <section aria-label="Mobile transactions list" className="space-y-3 md:hidden">
      {displayUnavailable && (
        <div
          className="glass-secondary flex items-start gap-2 px-4 py-2.5 text-xs"
          style={{ color: 'var(--text-secondary)' }}
        >
          <InfoIcon className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            {displayCurrency} display conversion unavailable — amounts reflect stored {baseCurrency}.
          </span>
        </div>
      )}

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
          <article
            key={tx.id}
            data-testid={`tx-mobile-card-${tx.id}`}
            className="glass-secondary p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => onInspect(tx)}
                className="min-w-0 text-left focus:outline-none focus-visible:underline cursor-pointer"
              >
                <p
                  className="text-sm font-medium leading-snug"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {tx.description}
                </p>
              </button>

              <span
                className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: isIncome ? 'var(--income-bg)' : 'var(--expense-bg)',
                  color: isIncome ? 'var(--income-fg)' : 'var(--expense-fg)',
                }}
              >
                {isIncome ? 'Income' : 'Expense'}
              </span>
            </div>

            {(isReadOnly || tx.historicalBeforeOpeningBalance) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {isReadOnly && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--brand-soft)',
                      color: 'var(--brand-primary)',
                    }}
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
                    className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-input)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Pre-Opening · Excluded from Balance
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-xs space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
                <p>{tx.categoryName}</p>
                <p className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {formatShortDate(tx.date)}
                </p>
              </div>

              <div className="text-right tabular-nums">
                <p
                  className="text-base font-semibold"
                  style={{ color: isIncome ? 'var(--income-fg)' : 'var(--expense-fg)' }}
                >
                  {isIncome ? '+' : '-'}
                  {formatMoney(display.amount, display.effectiveCurrency)}
                </p>
                {isForeign && (
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Orig: {formatMoney(tx.originalAmount, tx.originalCurrency)}
                  </p>
                )}
                {display.status === 'converted' && (
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Base: {formatMoney(display.baseAmount, tx.baseCurrency)}
                  </p>
                )}
              </div>
            </div>

            <div
              className="flex items-center justify-end gap-2 pt-2 border-t"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => onInspect(tx)}
                className="glass-control inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <EyeIcon className="h-3.5 w-3.5" />
                <span>Details</span>
              </button>
              <button
                type="button"
                onClick={() => onEdit(tx)}
                disabled={isReadOnly}
                className="glass-control inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <EditIcon className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(tx)}
                disabled={isReadOnly}
                className="glass-control inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                style={{ color: 'var(--expense-fg)' }}
              >
                <TrashIcon className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
