import type { DisplayCurrencyResolution } from '../../../services/apiTypes';
import type { CurrencyCode } from '../../../types/dashboard';
import type { DateRangePreset } from '../../../types/transactions';

export type AnalyticsRangePreset = DateRangePreset;

export type AnalyticsGroupByOption = 'auto' | 'day' | 'month';

export type AnalyticsAggregationGranularity = 'DAY' | 'MONTH';

export type ComparisonBaselineStatus =
  | 'COMPARABLE'
  | 'NO_PREVIOUS_BASELINE'
  | 'UNBOUNDED_RANGE';

export interface AnalyticsFilterState {
  readonly range: AnalyticsRangePreset;
  readonly startDate: string;
  readonly endDate: string;
  readonly groupBy: AnalyticsGroupByOption;
}

export interface AnalyticsPeriodOverviewView {
  readonly appliedRange: AnalyticsRangePreset;
  readonly appliedRangeLabel: string;
  readonly appliedStartDate: string | null;
  readonly appliedEndDate: string | null;
  readonly effectiveQualifyingStartDate: string | null;
  readonly effectiveQualifyingEndDate: string | null;
  readonly openingBalanceAsOfDate: string;
  readonly todayUtc: string;
  readonly baseCurrency: CurrencyCode;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly qualifyingTransactionCount: number;
  readonly excludedHistoricalCount: number;
  readonly totalIncomeBase: string;
  readonly totalExpensesBase: string;
  readonly netCashMovementBase: string;
  readonly averageMonthlyExpensesBase: string;
  readonly applicableReportingMonths: number;
  readonly averageMonthlyExpensesNote: string;
  readonly displayAmounts: {
    readonly totalIncome: string;
    readonly totalExpenses: string;
    readonly netCashMovement: string;
    readonly averageMonthlyExpenses: string;
  } | null;
  readonly spendingComparison: {
    readonly applicable: boolean;
    readonly currentPeriodStart: string | null;
    readonly currentPeriodEnd: string | null;
    readonly currentPeriodExpensesBase: string;
    readonly previousPeriodStart: string | null;
    readonly previousPeriodEnd: string | null;
    readonly previousPeriodExpensesBase: string;
    readonly absoluteChangeBase: string | null;
    readonly percentageChange: string | null;
    readonly baselineStatus: ComparisonBaselineStatus;
    readonly comparisonLabel: string;
    readonly displayAmounts: {
      readonly currentPeriodExpenses: string;
      readonly previousPeriodExpenses: string;
      readonly absoluteChange: string;
    } | null;
  };
}

export interface AnalyticsTrendBucketView {
  readonly periodKey: string;
  readonly label: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly incomeBase: string;
  readonly expenseBase: string;
  readonly netMovementBase: string;
  readonly transactionCount: number;
  readonly displayAmounts: {
    readonly income: string;
    readonly expense: string;
    readonly netMovement: string;
  } | null;
}

export interface AnalyticsMonthlyTrendView {
  readonly monthKey: string;
  readonly label: string;
  readonly year: number;
  readonly month: number;
  readonly incomeBase: string;
  readonly expenseBase: string;
  readonly netMovementBase: string;
  readonly transactionCount: number;
  readonly displayAmounts: {
    readonly income: string;
    readonly expense: string;
    readonly netMovement: string;
  } | null;
}

export interface AnalyticsTrendsView {
  readonly baseCurrency: CurrencyCode;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly requestedGroupBy: AnalyticsGroupByOption;
  readonly comparisonGranularity: AnalyticsAggregationGranularity;
  readonly comparisonSeries: ReadonlyArray<AnalyticsTrendBucketView>;
  readonly monthlyTrends: ReadonlyArray<AnalyticsMonthlyTrendView>;
}

export interface CategorySpendView {
  readonly rank: number;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly systemDefault: boolean;
  readonly totalAmountBase: string;
  readonly displayAmount: string | null;
  readonly transactionCount: number;
  readonly percentageShare: string | null;
}

export interface AnalyticsCategoriesView {
  readonly baseCurrency: CurrencyCode;
  readonly displayResolution: DisplayCurrencyResolution;
  readonly totalQualifyingExpensesBase: string;
  readonly displayTotalQualifyingExpenses: string | null;
  readonly totalExpenseTransactionCount: number;
  readonly categoriesWithSpendingCount: number;
  readonly breakdown: ReadonlyArray<CategorySpendView>;
  readonly highestSpendingCategories: ReadonlyArray<CategorySpendView>;
}

export interface AnalyticsWorkspaceData {
  readonly overview: AnalyticsPeriodOverviewView;
  readonly trends: AnalyticsTrendsView;
  readonly categories: AnalyticsCategoriesView;
}
