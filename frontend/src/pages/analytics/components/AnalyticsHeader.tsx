import { InfoIcon } from '../../../components/Icons';
import type { CurrencyCode } from '../../../types/dashboard';
import { formatShortDate } from '../../../utils/currency';
import type {
  AnalyticsFilterState,
  AnalyticsPeriodOverviewView,
  AnalyticsRangePreset,
} from '../types/analytics';

interface AnalyticsHeaderProps {
  filters: AnalyticsFilterState;
  customDraft: { startDate: string; endDate: string };
  customValidationError: string | null;
  overview: AnalyticsPeriodOverviewView | null;
  baseCurrency: CurrencyCode;
  displayCurrency: CurrencyCode;
  refreshing: boolean;
  onSelectPreset: (preset: AnalyticsRangePreset) => void;
  onChangeCustomDraft: (startDate: string, endDate: string) => void;
  onApplyCustomRange: () => void;
}

const PRESET_OPTIONS: ReadonlyArray<{ value: AnalyticsRangePreset; label: string }> = [
  { value: 'this_month', label: 'This Month' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'last_90_days', label: 'Last 90 Days' },
  { value: 'all_time', label: 'All Time' },
  { value: 'custom', label: 'Custom Range' },
];

export function AnalyticsHeader({
  filters,
  customDraft,
  customValidationError,
  overview,
  baseCurrency,
  displayCurrency,
  refreshing,
  onSelectPreset,
  onChangeCustomDraft,
  onApplyCustomRange,
}: AnalyticsHeaderProps) {
  const effectiveBase = overview?.baseCurrency ?? baseCurrency;
  const resolution = overview?.displayResolution;
  const conversionUnavailable =
    resolution?.status === 'UNAVAILABLE' ||
    (resolution !== undefined &&
      resolution.effectiveCurrency !== displayCurrency &&
      displayCurrency !== effectiveBase);

  return (
    <header className="glass-primary p-5 sm:p-7 space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5">
          <p
            className="text-[11px] font-semibold uppercase tracking-[0.11em]"
            style={{ color: 'var(--brand-primary)' }}
          >
            Financial Activity Reporting
          </p>
          <h1
            className="text-2xl sm:text-3xl font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Expense Analytics
          </h1>
          <p
            className="max-w-2xl text-sm leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            Recorded cash inflows, spending trends, and category distributions in{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{effectiveBase}</strong> based on
            post-opening transaction dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overview && (
            <span
              data-testid="analytics-period-pill"
              className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium"
              style={{
                backgroundColor: 'var(--glass-secondary-bg)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {overview.appliedRangeLabel} · {overview.qualifyingTransactionCount}{' '}
              {overview.qualifyingTransactionCount === 1 ? 'qualifying entry' : 'qualifying entries'}
            </span>
          )}

          {refreshing && (
            <span
              className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium animate-pulse"
              style={{
                backgroundColor: 'var(--accent-positive-soft)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-positive)',
              }}
            >
              Updating…
            </span>
          )}
        </div>
      </div>

      {/* Preset Date Range Controls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Reporting period presets">
          {PRESET_OPTIONS.map((option) => {
            const active = filters.range === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-testid={`analytics-range-${option.value}`}
                onClick={() => onSelectPreset(option.value)}
                aria-pressed={active}
                className="rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--brand-cta)' : 'var(--glass-secondary-bg)',
                  borderColor: active ? 'var(--brand-cta)' : 'var(--border-subtle)',
                  color: active ? '#FFFFFF' : 'var(--text-primary)',
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* Custom Date Picker Row */}
        {filters.range === 'custom' && (
          <div
            data-testid="analytics-custom-range-panel"
            className="glass-secondary p-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 min-w-[150px]">
              <label
                htmlFor="analytics-start-date"
                className="block text-[11px] font-semibold uppercase tracking-[0.06em] mb-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                Start Date
              </label>
              <input
                id="analytics-start-date"
                data-testid="analytics-custom-start"
                type="date"
                value={customDraft.startDate}
                max={overview?.todayUtc}
                onChange={(e) => onChangeCustomDraft(e.target.value, customDraft.endDate)}
                className="w-full rounded-[11px] border px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="flex-1 min-w-[150px]">
              <label
                htmlFor="analytics-end-date"
                className="block text-[11px] font-semibold uppercase tracking-[0.06em] mb-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                End Date
              </label>
              <input
                id="analytics-end-date"
                data-testid="analytics-custom-end"
                type="date"
                value={customDraft.endDate}
                max={overview?.todayUtc}
                onChange={(e) => onChangeCustomDraft(customDraft.startDate, e.target.value)}
                className="w-full rounded-[11px] border px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <button
              type="button"
              data-testid="analytics-apply-custom-btn"
              onClick={onApplyCustomRange}
              className="glass-cta rounded-xl px-4 py-2.5 text-sm font-medium text-white cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              Apply Range
            </button>
          </div>
        )}

        {customValidationError && (
          <p
            role="alert"
            data-testid="analytics-custom-validation-error"
            className="text-xs font-medium px-1"
            style={{ color: 'var(--expense-fg)' }}
          >
            {customValidationError}
          </p>
        )}

        {/* Option 3 Display Currency & Historical Cutoff Advisories */}
        {(conversionUnavailable || (overview && overview.excludedHistoricalCount > 0)) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {conversionUnavailable && (
              <span
                data-testid="analytics-currency-unavailable"
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--glass-secondary-bg)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-secondary)',
                }}
              >
                <InfoIcon className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {displayCurrency} display conversion unavailable · showing stored{' '}
                  {effectiveBase} base values
                </span>
              </span>
            )}

            {overview && overview.excludedHistoricalCount > 0 && (
              <span
                data-testid="analytics-historical-cutoff-note"
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs"
                style={{
                  backgroundColor: 'var(--glass-secondary-bg)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <InfoIcon className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {overview.excludedHistoricalCount} pre-opening{' '}
                  {overview.excludedHistoricalCount === 1 ? 'entry' : 'entries'} on or before{' '}
                  {formatShortDate(overview.openingBalanceAsOfDate)} excluded per opening-balance
                  cutoff
                </span>
              </span>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
