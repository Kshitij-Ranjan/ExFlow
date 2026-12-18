import type { CurrencyCode } from '../../../types/dashboard';
import { formatMoney, formatShortDate, getCurrencyMinorUnitDigits } from '../../../utils/currency';
import { isNegativeDecimal } from '../../../utils/decimal';
import type { AnalyticsPeriodOverviewView } from '../types/analytics';

interface AnalyticsOverviewProps {
  overview: AnalyticsPeriodOverviewView;
  displayCurrency: CurrencyCode;
}

export function AnalyticsOverview({ overview, displayCurrency }: AnalyticsOverviewProps) {
  const resolution = overview.displayResolution;
  const convertedWithProvider =
    resolution.status === 'CONVERTED' &&
    resolution.conversionApplied &&
    overview.displayAmounts !== null;

  const effectiveCurrency: CurrencyCode = convertedWithProvider
    ? resolution.effectiveCurrency
    : overview.baseCurrency;

  const digits = getCurrencyMinorUnitDigits(effectiveCurrency);
  const netValue = convertedWithProvider && overview.displayAmounts
    ? overview.displayAmounts.netCashMovement
    : overview.netCashMovementBase;
  const netIsNegative = isNegativeDecimal(netValue, digits);

  const cards = [
    {
      key: 'income',
      label: 'Total Income',
      value: convertedWithProvider && overview.displayAmounts
        ? overview.displayAmounts.totalIncome
        : overview.totalIncomeBase,
      baseValue: overview.totalIncomeBase,
      showSign: false,
      color: 'var(--income-fg)',
      caption: `Recorded qualifying inflows in ${effectiveCurrency}`,
    },
    {
      key: 'expenses',
      label: 'Total Expenses',
      value: convertedWithProvider && overview.displayAmounts
        ? overview.displayAmounts.totalExpenses
        : overview.totalExpensesBase,
      baseValue: overview.totalExpensesBase,
      showSign: false,
      color: 'var(--expense-fg)',
      caption: `Recorded qualifying outflows in ${effectiveCurrency}`,
    },
    {
      key: 'net',
      label: 'Net Cash Movement',
      value: netValue,
      baseValue: overview.netCashMovementBase,
      showSign: true,
      color: netIsNegative ? 'var(--expense-fg)' : 'var(--income-fg)',
      caption: 'Qualifying income minus qualifying expenses (excludes opening balance)',
    },
    {
      key: 'avg-monthly',
      label: 'Average Monthly Expenses',
      value: convertedWithProvider && overview.displayAmounts
        ? overview.displayAmounts.averageMonthlyExpenses
        : overview.averageMonthlyExpensesBase,
      baseValue: overview.averageMonthlyExpensesBase,
      showSign: false,
      color: 'var(--text-primary)',
      caption:
        overview.applicableReportingMonths > 0
          ? `Across ${overview.applicableReportingMonths} calendar ${
              overview.applicableReportingMonths === 1 ? 'month' : 'months'
            } (includes zero-activity & partial months)`
          : 'No post-opening calendar months in range',
    },
  ];

  return (
    <section aria-label="Financial activity overview" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Opening balance excluded · Qualifying window{' '}
          {overview.effectiveQualifyingStartDate && overview.effectiveQualifyingEndDate
            ? `${formatShortDate(overview.effectiveQualifyingStartDate)} – ${formatShortDate(
                overview.effectiveQualifyingEndDate
              )}`
            : `after ${formatShortDate(overview.openingBalanceAsOfDate)}`}
        </div>

        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Units: <strong style={{ color: 'var(--text-primary)' }}>{effectiveCurrency}</strong>
          {displayCurrency !== effectiveCurrency ? ` (requested ${displayCurrency})` : ''}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article
            key={card.key}
            data-testid={`analytics-overview-card-${card.key}`}
            className="glass-secondary p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-semibold uppercase tracking-[0.08em]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {card.label}
              </span>
              <span
                className="text-[11px] font-medium rounded-md px-1.5 py-0.5 border"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                {effectiveCurrency}
              </span>
            </div>

            <p
              data-testid={`analytics-overview-value-${card.key}`}
              className="text-2xl font-semibold tracking-tight tabular-nums leading-tight"
              style={{ color: card.color }}
            >
              {formatMoney(card.value, effectiveCurrency, { showSign: card.showSign })}
            </p>

            <div className="space-y-1">
              <p className="text-xs leading-snug" style={{ color: 'var(--text-muted)' }}>
                {card.caption}
              </p>
              {convertedWithProvider && resolution.source && (
                <p className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  Base: {formatMoney(card.baseValue, overview.baseCurrency)} ({resolution.source})
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
