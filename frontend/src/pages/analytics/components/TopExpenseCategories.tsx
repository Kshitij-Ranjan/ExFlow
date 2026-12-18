import type { CurrencyCode } from '../../../types/dashboard';
import { formatMoney, getCurrencyMinorUnitDigits } from '../../../utils/currency';
import {
  computeDecimalVisualRatio,
  findMaxPositiveDecimalString,
} from '../adapters/analyticsAdapter';
import type { AnalyticsCategoriesView } from '../types/analytics';

interface TopExpenseCategoriesProps {
  categories: AnalyticsCategoriesView;
}

export function TopExpenseCategories({ categories }: TopExpenseCategoriesProps) {
  const resolution = categories.displayResolution;
  const convertedWithProvider =
    resolution.status === 'CONVERTED' && resolution.conversionApplied;
  const effectiveCurrency: CurrencyCode = convertedWithProvider
    ? resolution.effectiveCurrency
    : categories.baseCurrency;
  const digits = getCurrencyMinorUnitDigits(effectiveCurrency);

  const ranked = categories.highestSpendingCategories;
  const maxStr = findMaxPositiveDecimalString(
    ranked.map((item) => item.totalAmountBase),
    digits
  );

  return (
    <section
      aria-label="Highest spending expense categories"
      data-testid="analytics-highest-spending"
      className="glass-primary p-5 sm:p-6 space-y-4"
    >
      <div>
        <h2
          className="text-lg font-semibold tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          Highest Spending Categories
        </h2>
        <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          Top expense categories ranked by total recorded outflow in {effectiveCurrency}.
        </p>
      </div>

      {ranked.length === 0 ? (
        <div
          data-testid="highest-spending-empty"
          className="glass-secondary p-8 text-center space-y-1.5"
        >
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            No ranked expense categories yet
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Top spending categories appear once qualifying expense transactions exist in the
            selected period.
          </p>
        </div>
      ) : (
        <ol className="space-y-3">
          {ranked.map((item) => {
            const amount =
              convertedWithProvider && item.displayAmount !== null
                ? item.displayAmount
                : item.totalAmountBase;
            const widthPct = Math.max(
              6,
              Math.round(computeDecimalVisualRatio(item.totalAmountBase, maxStr, digits) * 100)
            );

            return (
              <li
                key={item.categoryId}
                data-testid={`top-category-rank-${item.rank}`}
                className="glass-secondary p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--brand-soft)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      #{item.rank}
                    </span>
                    <div className="min-w-0">
                      <p
                        className="text-sm font-medium truncate"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.categoryName}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {item.transactionCount}{' '}
                        {item.transactionCount === 1 ? 'transaction' : 'transactions'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-sm font-semibold" style={{ color: 'var(--expense-fg)' }}>
                      {formatMoney(amount, effectiveCurrency)}
                    </p>
                    {item.percentageShare !== null && (
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {item.percentageShare}% of expenses
                      </p>
                    )}
                  </div>
                </div>

                {/* Proportional Horizontal Bar */}
                <div
                  className="h-2 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--border-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: 'var(--expense-fg)',
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
