import { AlertCircleIcon } from '../../components/Icons';
import type { CurrencyCode } from '../../types/dashboard';
import { AnalyticsHeader } from './components/AnalyticsHeader';
import { AnalyticsOverview } from './components/AnalyticsOverview';
import { CategoryBreakdown } from './components/CategoryBreakdown';
import { IncomeExpenseChart } from './components/IncomeExpenseChart';
import { MonthlyTrendChart } from './components/MonthlyTrendChart';
import { SpendingComparison } from './components/SpendingComparison';
import { TopExpenseCategories } from './components/TopExpenseCategories';
import { useAnalyticsData } from './hooks/useAnalyticsData';

interface ExpenseAnalyticsPageProps {
  baseCurrency: CurrencyCode;
  displayCurrency: CurrencyCode;
  workspaceKey?: string;
}

export function ExpenseAnalyticsPage({
  baseCurrency,
  displayCurrency,
  workspaceKey,
}: ExpenseAnalyticsPageProps) {
  const {
    filters,
    customRangeDraft,
    customValidationError,
    data,
    loading,
    refreshing,
    error,
    selectRangePreset,
    updateCustomDraft,
    applyCustomRange,
    setGroupBy,
    retry,
  } = useAnalyticsData({ displayCurrency, workspaceKey });

  return (
    <div data-testid="expense-analytics-page" className="space-y-6 pb-8">
      <AnalyticsHeader
        filters={filters}
        customDraft={customRangeDraft}
        customValidationError={customValidationError}
        overview={data?.overview ?? null}
        baseCurrency={baseCurrency}
        displayCurrency={displayCurrency}
        refreshing={refreshing}
        onSelectPreset={selectRangePreset}
        onChangeCustomDraft={updateCustomDraft}
        onApplyCustomRange={applyCustomRange}
      />

      {error && (
        <section
          role="alert"
          data-testid="analytics-error-banner"
          className="glass-primary p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircleIcon
              className="h-5 w-5 shrink-0 mt-0.5"
              style={{ color: 'var(--expense-fg)' }}
            />
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Unable to load expense analytics
              </h2>
              <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                {error}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="analytics-retry-btn"
            onClick={retry}
            className="glass-cta rounded-xl px-4 py-2 text-sm font-medium text-white cursor-pointer self-start sm:self-auto"
            style={{ backgroundColor: 'var(--brand-cta)' }}
          >
            Retry
          </button>
        </section>
      )}

      {loading && !data ? (
        <div
          role="status"
          data-testid="analytics-loading-skeleton"
          className="space-y-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="glass-secondary h-[132px] animate-pulse p-5" />
            ))}
          </div>
          <div className="glass-primary h-[300px] animate-pulse p-6" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="glass-primary h-[280px] animate-pulse p-6" />
            <div className="glass-primary h-[280px] animate-pulse p-6" />
          </div>
        </div>
      ) : data ? (
        <>
          <AnalyticsOverview overview={data.overview} displayCurrency={displayCurrency} />

          <IncomeExpenseChart
            trends={data.trends}
            requestedGroupBy={filters.groupBy}
            onChangeGroupBy={setGroupBy}
          />

          <MonthlyTrendChart trends={data.trends} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <CategoryBreakdown categories={data.categories} />
            </div>
            <div className="xl:col-span-5">
              <TopExpenseCategories categories={data.categories} />
            </div>
          </div>

          <SpendingComparison overview={data.overview} />
        </>
      ) : null}
    </div>
  );
}
