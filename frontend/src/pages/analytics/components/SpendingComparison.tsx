import type { CurrencyCode } from '../../../types/dashboard';
import { formatMoney, formatShortDate, getCurrencyMinorUnitDigits } from '../../../utils/currency';
import { isNegativeDecimal } from '../../../utils/decimal';
import type { AnalyticsPeriodOverviewView } from '../types/analytics';

interface SpendingComparisonProps {
  overview: AnalyticsPeriodOverviewView;
}

export function SpendingComparison({ overview }: SpendingComparisonProps) {
  const comparison = overview.spendingComparison;
  const resolution = overview.displayResolution;
  const convertedWithProvider =
    resolution.status === 'CONVERTED' &&
    resolution.conversionApplied &&
    comparison.displayAmounts !== null;

  const effectiveCurrency: CurrencyCode = convertedWithProvider
    ? resolution.effectiveCurrency
    : overview.baseCurrency;
  const digits = getCurrencyMinorUnitDigits(effectiveCurrency);

  const currentExpenses = convertedWithProvider && comparison.displayAmounts
    ? comparison.displayAmounts.currentPeriodExpenses
    : comparison.currentPeriodExpensesBase;
  const previousExpenses = convertedWithProvider && comparison.displayAmounts
    ? comparison.displayAmounts.previousPeriodExpenses
    : comparison.previousPeriodExpensesBase;
  const absoluteChange = convertedWithProvider && comparison.displayAmounts
    ? comparison.displayAmounts.absoluteChange
    : comparison.absoluteChangeBase;

  const changeNegative = absoluteChange !== null && isNegativeDecimal(absoluteChange, digits);
  const changeColor =
    absoluteChange === null || comparison.baselineStatus !== 'COMPARABLE'
      ? 'var(--text-primary)'
      : changeNegative
        ? 'var(--income-fg)' // Expense decrease is favorable movement
        : 'var(--expense-fg)';

  return (
    <section
      aria-label="Period-over-period spending patterns"
      data-testid="analytics-spending-comparison"
      className="glass-primary p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            className="text-lg font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Spending Patterns
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Historical period-over-period expense comparison in {effectiveCurrency}.
          </p>
        </div>

        <span
          className="text-[11px] font-medium self-start rounded-full border px-2.5 py-0.5"
          style={{
            backgroundColor: 'var(--glass-secondary-bg)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {comparison.baselineStatus === 'COMPARABLE'
            ? 'Comparable Baseline'
            : comparison.baselineStatus === 'UNBOUNDED_RANGE'
              ? 'All Time Selected'
              : 'No Previous Baseline'}
        </span>
      </div>

      {!comparison.applicable ? (
        <div
          className="glass-secondary p-4 text-sm"
          style={{ color: 'var(--text-secondary)' }}
        >
          <p className="font-medium" style={{ color: 'var(--text-primary)' }}>
            {comparison.comparisonLabel}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Select Last 7 Days, Last 30 Days, Last 90 Days, This Month, or a bounded Custom Range
            to compare expenses against the preceding equal-length period.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-4">
          <div className="glass-secondary p-4 space-y-1">
            <span
              className="text-[11px] font-semibold uppercase tracking-[0.07em]"
              style={{ color: 'var(--text-secondary)' }}
            >
              Current Period
            </span>
            <p
              data-testid="spending-current-value"
              className="text-xl font-semibold tabular-nums"
              style={{ color: 'var(--text-primary)' }}
            >
              {formatMoney(currentExpenses, effectiveCurrency)}
            </p>
            {comparison.currentPeriodStart && comparison.currentPeriodEnd && (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {formatShortDate(comparison.currentPeriodStart)} –{' '}
                {formatShortDate(comparison.currentPeriodEnd)}
              </p>
            )}
          </div>

          <div className="glass-secondary p-4 space-y-1">
            <span
              className="text-[11px] font-semibold uppercase tracking-[0.07em]"
              style={{ color: 'var(--text-secondary)' }}
            >
              Previous Comparable Period
            </span>
            <p
              data-testid="spending-previous-value"
              className="text-xl font-semibold tabular-nums"
              style={{ color: 'var(--text-primary)' }}
            >
              {formatMoney(previousExpenses, effectiveCurrency)}
            </p>
            {comparison.previousPeriodStart && comparison.previousPeriodEnd && (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {formatShortDate(comparison.previousPeriodStart)} –{' '}
                {formatShortDate(comparison.previousPeriodEnd)}
              </p>
            )}
          </div>

          <div className="glass-secondary p-4 space-y-1">
            <span
              className="text-[11px] font-semibold uppercase tracking-[0.07em]"
              style={{ color: 'var(--text-secondary)' }}
            >
              Absolute Change
            </span>
            <p
              data-testid="spending-abs-change"
              className="text-xl font-semibold tabular-nums"
              style={{ color: changeColor }}
            >
              {absoluteChange !== null
                ? formatMoney(absoluteChange, effectiveCurrency, { showSign: true })
                : '—'}
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Current minus previous period
            </p>
          </div>

          <div className="glass-secondary p-4 space-y-1">
            <span
              className="text-[11px] font-semibold uppercase tracking-[0.07em]"
              style={{ color: 'var(--text-secondary)' }}
            >
              Percentage Change
            </span>
            {comparison.percentageChange !== null ? (
              <>
                <p
                  data-testid="spending-pct-change"
                  className="text-xl font-semibold tabular-nums"
                  style={{ color: changeColor }}
                >
                  {isNegativeDecimal(comparison.percentageChange, 2) ||
                  comparison.percentageChange === '0.00' ||
                  comparison.percentageChange === '0'
                    ? `${comparison.percentageChange}%`
                    : `+${comparison.percentageChange}%`}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  vs prior comparable baseline
                </p>
              </>
            ) : (
              <>
                <p
                  data-testid="spending-no-baseline"
                  className="text-sm font-semibold pt-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {comparison.comparisonLabel}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {isNegativeDecimal(previousExpenses, digits)
                    ? 'Prior period net expenses reflect a negative recovery baseline'
                    : 'Prior period qualifying expenses are zero'}
                </p>
              </>
            )}
          </div>
        </div>
      )}

      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
        Historical spending comparisons reflect recorded post-opening cash outflows only and do
        not forecast future expenses.
      </p>
    </section>
  );
}
