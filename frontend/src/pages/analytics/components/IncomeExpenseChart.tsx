import { useState } from 'react';
import type { CurrencyCode } from '../../../types/dashboard';
import { formatMoney, getCurrencyMinorUnitDigits } from '../../../utils/currency';
import { addDecimalMoney, isNegativeDecimal, toMinorUnits } from '../../../utils/decimal';
import { findMaxAbsDecimalString } from '../adapters/analyticsAdapter';
import type {
  AnalyticsGroupByOption,
  AnalyticsTrendsView,
} from '../types/analytics';

interface IncomeExpenseChartProps {
  trends: AnalyticsTrendsView;
  requestedGroupBy: AnalyticsGroupByOption;
  onChangeGroupBy: (groupBy: AnalyticsGroupByOption) => void;
}

function signedBarYAndHeight(
  value: string,
  maxAbsStr: string,
  zeroY: number,
  upHeight: number,
  downHeight: number,
  digits: number
): { y: number; height: number; isNegative: boolean } {
  const maxUnits = toMinorUnits(maxAbsStr, digits);
  const valUnits = toMinorUnits(value, digits);
  if (maxUnits <= 0n || valUnits === 0n) {
    return { y: zeroY, height: 0, isNegative: false };
  }
  const absUnits = valUnits < 0n ? -valUnits : valUnits;
  const clampedUnits = absUnits > maxUnits ? maxUnits : absUnits;
  const ratio = Number((clampedUnits * 10000n) / maxUnits) / 10000;
  if (valUnits > 0n) {
    const h = Math.max(4, ratio * upHeight);
    return { y: zeroY - h, height: h, isNegative: false };
  }
  const h = downHeight > 0 ? Math.max(4, ratio * downHeight) : 0;
  return { y: zeroY, height: h, isNegative: true };
}

export function IncomeExpenseChart({
  trends,
  requestedGroupBy,
  onChangeGroupBy,
}: IncomeExpenseChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const resolution = trends.displayResolution;
  const convertedWithProvider =
    resolution.status === 'CONVERTED' && resolution.conversionApplied;
  const effectiveCurrency: CurrencyCode = convertedWithProvider
    ? resolution.effectiveCurrency
    : trends.baseCurrency;
  const digits = getCurrencyMinorUnitDigits(effectiveCurrency);

  const series = trends.comparisonSeries.map((bucket) => ({
    ...bucket,
    income:
      convertedWithProvider && bucket.displayAmounts
        ? bucket.displayAmounts.income
        : bucket.incomeBase,
    expense:
      convertedWithProvider && bucket.displayAmounts
        ? bucket.displayAmounts.expense
        : bucket.expenseBase,
    net:
      convertedWithProvider && bucket.displayAmounts
        ? bucket.displayAmounts.netMovement
        : bucket.netMovementBase,
  }));

  const hasActivity = series.some((item) => item.transactionCount > 0);
  const netSummary = series.reduce(
    (acc, item) => addDecimalMoney(acc, item.net, digits),
    digits === 0 ? '0' : digits === 3 ? '0.000' : '0.00'
  );
  const netNegative = isNegativeDecimal(netSummary, digits);

  const maxAbsStr = findMaxAbsDecimalString(
    series.flatMap((b) => [b.income, b.expense]),
    digits
  );
  const hasNegativeBar = series.some(
    (b) => isNegativeDecimal(b.income, digits) || isNegativeDecimal(b.expense, digits)
  );

  const svgHeight = 250;
  const padTop = 20;
  const padBottom = 38;
  const padLeft = 18;
  const padRight = 18;
  const plotHeight = svgHeight - padTop - padBottom;
  const zeroY = hasNegativeBar ? padTop + plotHeight * 0.65 : padTop + plotHeight;
  const upHeight = zeroY - padTop;
  const downHeight = padTop + plotHeight - zeroY;

  const minSlotWidth = series.length > 24 ? 32 : series.length > 12 ? 46 : 64;
  const svgWidth = Math.max(660, padLeft + padRight + series.length * minSlotWidth);
  const slotWidth = series.length > 0 ? (svgWidth - padLeft - padRight) / series.length : 100;
  const barWidth = Math.max(6, Math.min(18, slotWidth * 0.28));

  const labelStep = series.length > 20 ? 3 : series.length > 10 ? 2 : 1;
  const activeItem =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < series.length
      ? series[hoveredIdx]
      : null;

  return (
    <section
      aria-label="Income versus expense comparison chart"
      data-testid="analytics-income-expense-section"
      className="glass-primary p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              className="text-lg font-semibold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Income vs. Expenses
            </h2>
            <span
              data-testid="analytics-comparison-granularity-badge"
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--glass-secondary-bg)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {trends.comparisonGranularity === 'DAY' ? 'Daily Buckets' : 'Monthly Buckets'} ·{' '}
              {effectiveCurrency}
            </span>
          </div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Period net movement:{' '}
            <strong
              className="tabular-nums"
              style={{ color: netNegative ? 'var(--expense-fg)' : 'var(--income-fg)' }}
            >
              {formatMoney(netSummary, effectiveCurrency, { showSign: true })}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Comparison bucket granularity"
            className="inline-flex rounded-xl border p-0.5"
            style={{
              backgroundColor: 'var(--glass-secondary-bg)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {(['auto', 'day', 'month'] as AnalyticsGroupByOption[]).map((opt) => {
              const selected = requestedGroupBy === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  data-testid={`analytics-groupby-${opt}`}
                  onClick={() => onChangeGroupBy(opt)}
                  className="rounded-[9px] px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer"
                  style={{
                    backgroundColor: selected ? 'var(--brand-cta)' : 'transparent',
                    color: selected ? '#FFFFFF' : 'var(--text-secondary)',
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legend + Live Hover Inspector */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-4" style={{ color: 'var(--text-secondary)' }}>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm inline-block"
              style={{ backgroundColor: 'var(--income-fg)' }}
            />
            Income
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm inline-block"
              style={{ backgroundColor: 'var(--expense-fg)' }}
            />
            Expenses
          </span>
        </div>

        {activeItem && (
          <div
            role="status"
            data-testid="income-expense-tooltip"
            className="rounded-xl border px-3 py-1.5 text-xs tabular-nums flex flex-wrap items-center gap-3"
            style={{
              backgroundColor: 'var(--tooltip-bg)',
              borderColor: 'var(--border-strong)',
              color: 'var(--tooltip-fg)',
            }}
          >
            <span className="font-semibold">{activeItem.label}</span>
            <span>In: {formatMoney(activeItem.income, effectiveCurrency)}</span>
            <span>Out: {formatMoney(activeItem.expense, effectiveCurrency)}</span>
            <span>
              Net: {formatMoney(activeItem.net, effectiveCurrency, { showSign: true })}
            </span>
            <span className="opacity-80">({activeItem.transactionCount} tx)</span>
          </div>
        )}
      </div>

      {series.length === 0 || !hasActivity ? (
        <div
          data-testid="income-expense-empty"
          className="glass-secondary p-8 text-center space-y-1.5"
        >
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            No qualifying income or expenses in this reporting window
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Periods without activity remain zero-valued. Record transactions or choose a wider
            date range to view comparison bars.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <svg
            role="img"
            aria-label="Grouped comparison bar chart of qualifying income versus expenses"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="h-[250px] w-full min-w-[600px] select-none"
          >
            {[0.33, 0.66, 1].map((tick) => {
              const y = zeroY - upHeight * tick;
              return (
                <line
                  key={`up-${tick}`}
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeDasharray="3 4"
                  strokeWidth={1}
                />
              );
            })}

            <line
              x1={padLeft}
              y1={zeroY}
              x2={svgWidth - padRight}
              y2={zeroY}
              stroke="var(--border-strong)"
              strokeWidth={1.25}
            />

            {series.map((item, idx) => {
              const cx = padLeft + idx * slotWidth + slotWidth / 2;
              const inc = signedBarYAndHeight(item.income, maxAbsStr, zeroY, upHeight, downHeight, digits);
              const exp = signedBarYAndHeight(item.expense, maxAbsStr, zeroY, upHeight, downHeight, digits);
              const isHovered = hoveredIdx === idx;

              return (
                <g
                  key={item.periodKey}
                  tabIndex={0}
                  aria-label={`${item.label}: Income ${formatMoney(item.income, effectiveCurrency)}, Expenses ${formatMoney(item.expense, effectiveCurrency)}, Net ${formatMoney(item.net, effectiveCurrency, { showSign: true })}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx((curr) => (curr === idx ? null : curr))}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx((curr) => (curr === idx ? null : curr))}
                  className="cursor-pointer outline-none"
                >
                  <rect
                    x={padLeft + idx * slotWidth}
                    y={padTop}
                    width={slotWidth}
                    height={plotHeight + padBottom - 8}
                    fill={isHovered ? 'var(--bg-hover)' : 'transparent'}
                    rx={6}
                  />

                  {inc.height > 0 ? (
                    <rect
                      x={cx - barWidth - 1.5}
                      y={inc.y}
                      width={barWidth}
                      height={inc.height}
                      rx={3}
                      fill="var(--income-fg)"
                      fillOpacity={isHovered ? 1 : 0.88}
                    />
                  ) : (
                    <circle
                      cx={cx - barWidth / 2 - 1.5}
                      cy={zeroY - 2}
                      r={1.5}
                      fill="var(--border-strong)"
                    />
                  )}

                  {exp.height > 0 ? (
                    <rect
                      x={cx + 1.5}
                      y={exp.y}
                      width={barWidth}
                      height={exp.height}
                      rx={3}
                      fill="var(--expense-fg)"
                      fillOpacity={isHovered ? 1 : 0.88}
                    />
                  ) : (
                    <circle
                      cx={cx + barWidth / 2 + 1.5}
                      cy={zeroY - 2}
                      r={1.5}
                      fill="var(--border-strong)"
                    />
                  )}

                  {(idx % labelStep === 0 || idx === series.length - 1) && (
                    <text
                      x={cx}
                      y={svgHeight - 12}
                      textAnchor="middle"
                      fontSize="10.5"
                      fill={isHovered ? 'var(--text-primary)' : 'var(--text-muted)'}
                      fontWeight={isHovered ? '600' : '400'}
                    >
                      {item.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}
