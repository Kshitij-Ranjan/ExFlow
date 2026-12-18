import { useState } from 'react';
import type { CurrencyCode } from '../../../types/dashboard';
import { formatMoney, getCurrencyMinorUnitDigits } from '../../../utils/currency';
import { isNegativeDecimal, toMinorUnits } from '../../../utils/decimal';
import {
  computeDecimalVisualRatio,
  findMaxAbsDecimalString,
} from '../adapters/analyticsAdapter';
import type { AnalyticsCategoriesView } from '../types/analytics';

interface CategoryBreakdownProps {
  categories: AnalyticsCategoriesView;
}

const SLICE_COLORS = [
  'var(--brand-primary)',
  'var(--expense-fg)',
  'var(--accent-positive)',
  'var(--text-primary)',
  'var(--accent-positive-deep)',
  'var(--text-secondary)',
];

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  startAngle: number,
  endAngle: number
): string {
  const startOuter = polarToCartesian(cx, cy, outerRadius, endAngle);
  const endOuter = polarToCartesian(cx, cy, outerRadius, startAngle);
  const startInner = polarToCartesian(cx, cy, innerRadius, endAngle);
  const endInner = polarToCartesian(cx, cy, innerRadius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';

  return [
    'M', startOuter.x.toFixed(2), startOuter.y.toFixed(2),
    'A', outerRadius, outerRadius, 0, largeArcFlag, 0, endOuter.x.toFixed(2), endOuter.y.toFixed(2),
    'L', endInner.x.toFixed(2), endInner.y.toFixed(2),
    'A', innerRadius, innerRadius, 0, largeArcFlag, 1, startInner.x.toFixed(2), startInner.y.toFixed(2),
    'Z',
  ].join(' ');
}

export function CategoryBreakdown({ categories }: CategoryBreakdownProps) {
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);

  const resolution = categories.displayResolution;
  const convertedWithProvider =
    resolution.status === 'CONVERTED' && resolution.conversionApplied;
  const effectiveCurrency: CurrencyCode = convertedWithProvider
    ? resolution.effectiveCurrency
    : categories.baseCurrency;

  const totalExpenses =
    convertedWithProvider && categories.displayTotalQualifyingExpenses !== null
      ? categories.displayTotalQualifyingExpenses
      : categories.totalQualifyingExpensesBase;

  const items = categories.breakdown;
  const hasExpenses = items.length > 0;
  const digits = getCurrencyMinorUnitDigits(effectiveCurrency);
  const totalUnits = toMinorUnits(categories.totalQualifyingExpensesBase, digits);
  const hasNegativeCategory = items.some((i) => isNegativeDecimal(i.totalAmountBase, digits));
  const canShowDonut = totalUnits > 0n && !hasNegativeCategory;

  let runningAngle = 0;
  const slices = items.map((item, idx) => {
    const amount =
      convertedWithProvider && item.displayAmount !== null
        ? item.displayAmount
        : item.totalAmountBase;
    const ratio = canShowDonut
      ? computeDecimalVisualRatio(
          item.totalAmountBase,
          categories.totalQualifyingExpensesBase,
          digits
        )
      : 0;
    const sweep = items.length === 1 ? 359.9 : Math.max(2, ratio * 360);
    const startAngle = runningAngle;
    const endAngle = Math.min(359.99, runningAngle + sweep);
    runningAngle = endAngle;
    return {
      item,
      amount,
      isRecovery: isNegativeDecimal(amount, digits),
      startAngle,
      endAngle,
      color: isNegativeDecimal(amount, digits)
        ? 'var(--income-fg)'
        : SLICE_COLORS[idx % SLICE_COLORS.length],
    };
  });

  const maxAbsCategoryStr = findMaxAbsDecimalString(
    items.map((i) => i.totalAmountBase),
    digits
  );
  const maxAbsUnits = toMinorUnits(maxAbsCategoryStr, digits);
  const hoveredSlice = slices.find((s) => s.item.categoryId === hoveredCatId) ?? null;

  return (
    <section
      aria-label="Expense category breakdown"
      data-testid="analytics-category-breakdown"
      className="glass-primary p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2
            className="text-lg font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Expense Category Breakdown
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {canShowDonut
              ? `Qualifying expense share by category (${effectiveCurrency}).`
              : `Signed category net expenses & payment recoveries reconciling to Total Expenses (${effectiveCurrency}).`}
          </p>
        </div>

        <span
          className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
          style={{
            backgroundColor: 'var(--glass-secondary-bg)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {categories.categoriesWithSpendingCount}{' '}
          {categories.categoriesWithSpendingCount === 1 ? 'Category' : 'Categories'}
        </span>
      </div>

      {!hasExpenses ? (
        <div
          data-testid="category-breakdown-empty"
          className="glass-secondary p-8 text-center space-y-1.5"
        >
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            No qualifying expenses in this period
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Category proportions are omitted until qualifying expense activity is recorded.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
          {/* Left Chart Panel: Donut when non-negative & total > 0; Signed Diverging Bars when reversals create negative category recoveries */}
          <div className="md:col-span-5 flex flex-col items-center justify-center">
            {canShowDonut ? (
              <div className="relative w-[220px] h-[220px]" data-testid="category-donut-chart">
                <svg
                  role="img"
                  aria-label="Donut chart showing expense category breakdown"
                  viewBox="0 0 220 220"
                  className="w-full h-full"
                >
                  {slices.map((slice) => {
                    const isHovered = hoveredCatId === slice.item.categoryId;
                    return (
                      <path
                        key={slice.item.categoryId}
                        d={describeDonutArc(
                          110,
                          110,
                          isHovered ? 96 : 90,
                          60,
                          slice.startAngle,
                          slice.endAngle
                        )}
                        fill={slice.color}
                        fillOpacity={hoveredCatId && !isHovered ? 0.45 : 0.92}
                        stroke="var(--glass-fallback-primary)"
                        strokeWidth="1.5"
                        tabIndex={0}
                        aria-label={`${slice.item.categoryName}: ${formatMoney(slice.amount, effectiveCurrency)}${
                          slice.item.percentageShare ? ` (${slice.item.percentageShare}%)` : ''
                        }`}
                        onMouseEnter={() => setHoveredCatId(slice.item.categoryId)}
                        onMouseLeave={() => setHoveredCatId(null)}
                        onFocus={() => setHoveredCatId(slice.item.categoryId)}
                        onBlur={() => setHoveredCatId(null)}
                        className="transition-all duration-150 cursor-pointer outline-none"
                      />
                    );
                  })}
                </svg>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                  <span
                    className="text-[10px] font-semibold uppercase tracking-[0.08em]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {hoveredSlice ? hoveredSlice.item.categoryName : 'Total Expenses'}
                  </span>
                  <span
                    className="mt-0.5 text-sm font-semibold tabular-nums leading-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {formatMoney(
                      hoveredSlice ? hoveredSlice.amount : totalExpenses,
                      effectiveCurrency
                    )}
                  </span>
                  {hoveredSlice?.item.percentageShare && (
                    <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                      {hoveredSlice.item.percentageShare}%
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div
                data-testid="category-signed-diverging-chart"
                className="glass-secondary w-full p-4 space-y-3"
              >
                <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  <span className="font-semibold uppercase tracking-[0.06em]">
                    Signed Diverging View
                  </span>
                  <span className="tabular-nums font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Net: {formatMoney(totalExpenses, effectiveCurrency)}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {slices.map((slice) => {
                    const units = toMinorUnits(slice.amount, digits);
                    const absUnits = units < 0n ? -units : units;
                    const pct = maxAbsUnits > 0n
                      ? Math.max(8, Math.round(Number((absUnits * 1000n) / maxAbsUnits) / 10))
                      : 0;
                    const isNeg = units < 0n;
                    return (
                      <div key={slice.item.categoryId} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                            {slice.item.categoryName}
                          </span>
                          <span
                            className="tabular-nums font-semibold"
                            style={{ color: isNeg ? 'var(--income-fg)' : 'var(--expense-fg)' }}
                          >
                            {formatMoney(slice.amount, effectiveCurrency)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 items-center h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-input)' }}>
                          <div className="flex justify-end h-full border-r" style={{ borderColor: 'var(--border-strong)' }}>
                            {isNeg && (
                              <div
                                className="h-full rounded-l-full"
                                style={{ width: `${pct}%`, backgroundColor: 'var(--income-fg)' }}
                              />
                            )}
                          </div>
                          <div className="flex justify-start h-full">
                            {!isNeg && units > 0n && (
                              <div
                                className="h-full rounded-r-full"
                                style={{ width: `${pct}%`, backgroundColor: 'var(--expense-fg)' }}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Percentage shares are omitted when cross-period payable reversals produce negative net recoveries.
                </p>
              </div>
            )}
          </div>

          {/* Right Breakdown Rows */}
          <div className="md:col-span-7 space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
            {slices.map((slice) => {
              const isHovered = hoveredCatId === slice.item.categoryId;
              return (
                <div
                  key={slice.item.categoryId}
                  data-testid={`category-breakdown-row-${slice.item.categoryId}`}
                  onMouseEnter={() => setHoveredCatId(slice.item.categoryId)}
                  onMouseLeave={() => setHoveredCatId(null)}
                  className="glass-secondary px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
                  style={{
                    borderColor: isHovered ? 'var(--border-strong)' : undefined,
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="text-sm font-medium truncate"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {slice.item.categoryName}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-medium border"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {slice.item.systemDefault ? 'Default' : 'Custom'}
                        </span>
                        {slice.isRecovery && (
                          <span
                            data-testid="category-net-recovery-badge"
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--income-bg)',
                              color: 'var(--income-fg)',
                            }}
                          >
                            Net Recovery
                          </span>
                        )}
                      </div>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {slice.item.transactionCount}{' '}
                        {slice.item.transactionCount === 1 ? 'entry' : 'entries'}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <p
                      className="text-sm font-semibold"
                      style={{ color: slice.isRecovery ? 'var(--income-fg)' : 'var(--text-primary)' }}
                    >
                      {formatMoney(slice.amount, effectiveCurrency)}
                    </p>
                    {slice.item.percentageShare !== null && (
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {slice.item.percentageShare}%
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
