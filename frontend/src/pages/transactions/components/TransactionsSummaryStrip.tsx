import type { CurrencyCode } from '../../../types/dashboard';
import type { TransactionSummary } from '../../../types/transactions';
import { formatMoney, formatShortDate, getCurrencyMinorUnitDigits } from '../../../utils/currency';
import { isNegativeDecimal } from '../../../utils/decimal';
import { InfoIcon } from '../../../components/Icons';

interface TransactionsSummaryStripProps {
  summary: TransactionSummary | null;
  displayCurrency: CurrencyCode;
  loading?: boolean;
}

export function TransactionsSummaryStrip({
  summary,
  displayCurrency,
  loading = false,
}: TransactionsSummaryStripProps) {
  if (loading && !summary) {
    return (
      <section aria-label="Date range financial summary" className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="glass-secondary h-[104px] animate-pulse px-5 py-4" />
        ))}
      </section>
    );
  }

  if (!summary) {
    return null;
  }

  const baseDigits = getCurrencyMinorUnitDigits(summary.baseCurrency);
  const resolution = summary.displayResolution;
  const convertedWithProvider =
    resolution.status === 'CONVERTED' &&
    resolution.conversionApplied &&
    summary.displaySummary !== null;

  const effectiveCurrency: CurrencyCode = convertedWithProvider
    ? resolution.effectiveCurrency
    : summary.baseCurrency;

  const conversionUnavailable =
    resolution.status === 'UNAVAILABLE' ||
    (effectiveCurrency !== displayCurrency && displayCurrency !== summary.baseCurrency);

  const isNetNegative = isNegativeDecimal(summary.netCashFlowBase, baseDigits);

  const cards = [
    {
      key: 'income',
      label: 'Total Income',
      amount: convertedWithProvider && summary.displaySummary
        ? summary.displaySummary.totalIncome
        : summary.totalIncomeBase,
      baseAmount: summary.totalIncomeBase,
      valueColor: 'var(--income-fg)',
      showSign: false,
    },
    {
      key: 'expenses',
      label: 'Total Expenses',
      amount: convertedWithProvider && summary.displaySummary
        ? summary.displaySummary.totalExpenses
        : summary.totalExpensesBase,
      baseAmount: summary.totalExpensesBase,
      valueColor: 'var(--expense-fg)',
      showSign: false,
    },
    {
      key: 'net',
      label: 'Net Cash Flow',
      amount: convertedWithProvider && summary.displaySummary
        ? summary.displaySummary.netCashFlow
        : summary.netCashFlowBase,
      baseAmount: summary.netCashFlowBase,
      valueColor: isNetNegative ? 'var(--expense-fg)' : 'var(--income-fg)',
      showSign: true,
    },
  ];

  return (
    <section aria-label="Date range financial summary" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
            {summary.appliedRangeLabel}
          </span>
          <span aria-hidden="true" style={{ color: 'var(--border-strong)' }}>·</span>
          <span>
            {summary.qualifyingTransactionCount}{' '}
            {summary.qualifyingTransactionCount === 1 ? 'qualifying entry' : 'qualifying entries'} in range
            {summary.openingBalanceAsOfDate
              ? ` (after ${formatShortDate(summary.openingBalanceAsOfDate)} cutoff; ignores search, type & category)`
              : ' (ignores search, type & category)'}
          </span>
        </div>

        {conversionUnavailable && (
          <span
            data-testid="transactions-summary-currency-unavailable"
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--glass-secondary-bg)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-secondary)',
            }}
          >
            <InfoIcon className="h-3.5 w-3.5 shrink-0" />
            <span>
              {displayCurrency} display conversion unavailable · showing {summary.baseCurrency}
            </span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        {cards.map((card) => (
          <article
            key={card.key}
            data-testid={`summary-card-${card.key}`}
            className="glass-secondary px-5 py-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-semibold uppercase tracking-[0.08em]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {card.label}
              </span>
              <span
                className="text-[11px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                {effectiveCurrency}
              </span>
            </div>

            <p
              data-testid={`summary-value-${card.key}`}
              className="mt-2.5 text-xl sm:text-2xl font-semibold tracking-tight tabular-nums leading-tight"
              style={{ color: card.valueColor }}
            >
              {formatMoney(card.amount, effectiveCurrency, {
                showSign: card.showSign,
              })}
            </p>

            {convertedWithProvider && resolution.source && (
              <p className="mt-1.5 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                Stored base: {formatMoney(card.baseAmount, summary.baseCurrency)} ({resolution.source})
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
