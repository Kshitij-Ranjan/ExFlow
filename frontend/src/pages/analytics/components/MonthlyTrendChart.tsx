import { useState } from 'react';
import type { CurrencyCode } from '../../../types/dashboard';
import { formatMoney, getCurrencyMinorUnitDigits } from '../../../utils/currency';
import { isNegativeDecimal, toMinorUnits } from '../../../utils/decimal';
import { findMaxAbsDecimalString } from '../adapters/analyticsAdapter';
import type { AnalyticsTrendsView } from '../types/analytics';

interface MonthlyTrendChartProps {
  trends: AnalyticsTrendsView;
}

function signedPlotY(
  value: string,
  maxAbsStr: string,
  zeroY: number,
  halfHeight: number,
  digits: number
): number {
  const maxUnits = toMinorUnits(maxAbsStr, digits);
  if (maxUnits <= 0n) return zeroY;
  const valUnits = toMinorUnits(value, digits);
  const clampedUnits =
    valUnits > maxUnits ? maxUnits : valUnits < -maxUnits ? -maxUnits : valUnits;
  const scaledTenThousandths = (clampedUnits * 10000n) / maxUnits;
  const ratio = Number(scaledTenThousandths) / 10000;
  return zeroY - ratio * halfHeight;
}

export function MonthlyTrendChart({ trends }: MonthlyTrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const resolution = trends.displayResolution;
  const convertedWithProvider =
    resolution.status === 'CONVERTED' && resolution.conversionApplied;
  const effectiveCurrency: CurrencyCode = convertedWithProvider
    ? resolution.effectiveCurrency
    : trends.baseCurrency;
  const digits = getCurrencyMinorUnitDigits(effectiveCurrency);

  const months = trends.monthlyTrends.map((m) => ({
    ...m,
    income:
      convertedWithProvider && m.displayAmounts ? m.displayAmounts.income : m.incomeBase,
    expense:
      convertedWithProvider && m.displayAmounts ? m.displayAmounts.expense : m.expenseBase,
    net:
      convertedWithProvider && m.displayAmounts
        ? m.displayAmounts.netMovement
        : m.netMovementBase,
  }));

  const hasActivity = months.some((m) => m.transactionCount > 0);
  const maxAbsStr = findMaxAbsDecimalString(
    months.flatMap((m) => [m.income, m.expense, m.net]),
    digits
  );

  // Use zero-baseline layout whenever any month has negative income, expense, or net movement
  const hasNegativeSeries = months.some(
    (m) =>
      isNegativeDecimal(m.net, digits) ||
      isNegativeDecimal(m.income, digits) ||
      isNegativeDecimal(m.expense, digits)
  );
  const svgHeight = 270;
  const padTop = 22;
  const padBottom = 40;
  const padLeft = 20;
  const padRight = 20;
  const plotHeight = svgHeight - padTop - padBottom;
  const zeroY = hasNegativeSeries ? padTop + plotHeight * 0.65 : padTop + plotHeight;
  const upHeight = zeroY - padTop;
  const downHeight = padTop + plotHeight - zeroY;

  const slotMinWidth = months.length > 24 ? 46 : months.length > 12 ? 56 : 74;
  const svgWidth = Math.max(660, padLeft + padRight + months.length * slotMinWidth);
  const slotWidth = months.length > 0 ? (svgWidth - padLeft - padRight) / months.length : 100;
  const barWidth = Math.max(8, Math.min(18, slotWidth * 0.28));
  const labelStep = months.length > 30 ? 3 : months.length > 16 ? 2 : 1;

  const netPoints = months.map((m, idx) => {
    const x = padLeft + idx * slotWidth + slotWidth / 2;
    const valUnits = toMinorUnits(m.net, digits);
    const maxUnits = toMinorUnits(maxAbsStr, digits);
    let y = zeroY;
    if (maxUnits > 0n && valUnits !== 0n) {
      if (valUnits > 0n) {
        y = signedPlotY(m.net, maxAbsStr, zeroY, upHeight, digits);
      } else if (hasNegativeSeries && downHeight > 0) {
        y = signedPlotY(m.net, maxAbsStr, zeroY, downHeight, digits);
      }
    }
    return { x, y, month: m };
  });

  const netPolyline = netPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const activeMonth =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < months.length
      ? months[hoveredIdx]
      : null;

  return (
    <section
      aria-label="Monthly financial trends across reporting history"
      data-testid="analytics-monthly-trends-section"
      className="glass-primary p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              className="text-lg font-semibold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Monthly Financial Trends
            </h2>
            <span
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--glass-secondary-bg)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {months.length} {months.length === 1 ? 'Month' : 'Months'} · {effectiveCurrency}
            </span>
          </div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Chronological monthly income, expenses, and net cash movement across your selected
            reporting horizon.
          </p>
        </div>
      </div>

      {/* Legend + Tooltip */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4" style={{ color: 'var(--text-secondary)' }}>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm inline-block"
              style={{ backgroundColor: 'var(--income-fg)' }}
            />
            Monthly Income
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm inline-block"
              style={{ backgroundColor: 'var(--expense-fg)' }}
            />
            Monthly Expenses
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-0.5 w-4 inline-block rounded-full"
              style={{ backgroundColor: 'var(--text-primary)' }}
            />
            Net Movement
          </span>
        </div>

        {activeMonth && (
          <div
            role="status"
            data-testid="monthly-trend-tooltip"
            className="rounded-xl border px-3 py-1.5 text-xs tabular-nums flex flex-wrap items-center gap-3"
            style={{
              backgroundColor: 'var(--tooltip-bg)',
              borderColor: 'var(--border-strong)',
              color: 'var(--tooltip-fg)',
            }}
          >
            <span className="font-semibold">{activeMonth.label}</span>
            <span>Income: {formatMoney(activeMonth.income, effectiveCurrency)}</span>
            <span>Expenses: {formatMoney(activeMonth.expense, effectiveCurrency)}</span>
            <span>
              Net: {formatMoney(activeMonth.net, effectiveCurrency, { showSign: true })}
            </span>
          </div>
        )}
      </div>

      {months.length === 0 || !hasActivity ? (
        <div
          data-testid="monthly-trends-empty"
          className="glass-secondary p-8 text-center space-y-1.5"
        >
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            No monthly activity recorded yet
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Multi-year monthly income, expense, and net movement trends will populate automatically
            as qualifying transactions are recorded.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <svg
            role="img"
            aria-label="Chronological monthly income, expense, and net cash movement trend chart"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            style={{ minWidth: `${svgWidth}px` }}
            className="h-[270px] w-full select-none"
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

            {/* Zero baseline */}
            <line
              x1={padLeft}
              y1={zeroY}
              x2={svgWidth - padRight}
              y2={zeroY}
              stroke="var(--border-strong)"
              strokeWidth={1.3}
            />

            {months.map((m, idx) => {
              const cx = padLeft + idx * slotWidth + slotWidth / 2;
              const incUnits = toMinorUnits(m.income, digits);
              const expUnits = toMinorUnits(m.expense, digits);
              const incNeg = incUnits < 0n;
              const expNeg = expUnits < 0n;
              const incTargetY = incNeg
                ? signedPlotY(m.income, maxAbsStr, zeroY, downHeight, digits)
                : signedPlotY(m.income, maxAbsStr, zeroY, upHeight, digits);
              const expTargetY = expNeg
                ? signedPlotY(m.expense, maxAbsStr, zeroY, downHeight, digits)
                : signedPlotY(m.expense, maxAbsStr, zeroY, upHeight, digits);
              const incHeight = incUnits !== 0n ? Math.max(4, Math.abs(incTargetY - zeroY)) : 0;
              const expHeight = expUnits !== 0n ? Math.max(4, Math.abs(expTargetY - zeroY)) : 0;
              const incY = incNeg ? zeroY : zeroY - incHeight;
              const expY = expNeg ? zeroY : zeroY - expHeight;
              const isHovered = hoveredIdx === idx;

              return (
                <g
                  key={m.monthKey}
                  tabIndex={0}
                  aria-label={`${m.label}: Income ${formatMoney(m.income, effectiveCurrency)}, Expenses ${formatMoney(m.expense, effectiveCurrency)}, Net ${formatMoney(m.net, effectiveCurrency, { showSign: true })}`}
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

                  {incHeight > 0 && (
                    <rect
                      x={cx - barWidth - 1.5}
                      y={incY}
                      width={barWidth}
                      height={incHeight}
                      rx={3}
                      fill="var(--income-fg)"
                      fillOpacity={isHovered ? 0.95 : 0.72}
                    />
                  )}

                  {expHeight > 0 && (
                    <rect
                      x={cx + 1.5}
                      y={expY}
                      width={barWidth}
                      height={expHeight}
                      rx={3}
                      fill="var(--expense-fg)"
                      fillOpacity={isHovered ? 0.95 : 0.72}
                    />
                  )}

                  {(idx % labelStep === 0 || idx === months.length - 1) && (
                    <text
                      x={cx}
                      y={svgHeight - 12}
                      textAnchor="middle"
                      fontSize="10.5"
                      fill={isHovered ? 'var(--text-primary)' : 'var(--text-muted)'}
                      fontWeight={isHovered ? '600' : '400'}
                    >
                      {m.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Net Movement Polyline */}
            {netPoints.length > 1 && (
              <polyline
                fill="none"
                stroke="var(--text-primary)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={netPolyline}
                pointerEvents="none"
              />
            )}

            {netPoints.map((pt, idx) => (
              <circle
                key={`net-${pt.month.monthKey}`}
                cx={pt.x}
                cy={pt.y}
                r={hoveredIdx === idx ? 4.8 : 3.2}
                fill={
                  isNegativeDecimal(pt.month.net, digits)
                    ? 'var(--expense-fg)'
                    : 'var(--brand-primary)'
                }
                stroke="var(--text-primary)"
                strokeWidth="1.5"
                pointerEvents="none"
              />
            ))}
          </svg>
        </div>
      )}
    </section>
  );
}
