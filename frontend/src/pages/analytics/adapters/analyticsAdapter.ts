import type {
  AnalyticsCategoryBreakdownResponse,
  AnalyticsOverviewResponse,
  AnalyticsTrendsResponse,
} from '../../../services/apiTypes';
import { isApiError } from '../../../services/apiErrors';
import { buildAppliedRangeLabel } from '../../../services/transactionsAdapter';
import type { CurrencyCode } from '../../../types/dashboard';
import type { DateRangePreset } from '../../../types/transactions';
import { toMinorUnits } from '../../../utils/decimal';
import type {
  AnalyticsCategoriesView,
  AnalyticsGroupByOption,
  AnalyticsPeriodOverviewView,
  AnalyticsTrendsView,
  ComparisonBaselineStatus,
} from '../types/analytics';

function normalizePreset(raw: string): DateRangePreset {
  switch (raw) {
    case 'this_month':
    case 'last_7_days':
    case 'last_30_days':
    case 'last_90_days':
    case 'all_time':
    case 'custom':
      return raw;
    default:
      return 'this_month';
  }
}

export function mapAnalyticsOverviewDto(
  dto: AnalyticsOverviewResponse
): AnalyticsPeriodOverviewView {
  const preset = normalizePreset(dto.appliedRange);
  return {
    appliedRange: preset,
    appliedRangeLabel: buildAppliedRangeLabel(
      preset,
      dto.appliedStartDate ?? dto.effectiveQualifyingStartDate,
      dto.appliedEndDate ?? dto.effectiveQualifyingEndDate
    ),
    appliedStartDate: dto.appliedStartDate,
    appliedEndDate: dto.appliedEndDate,
    effectiveQualifyingStartDate: dto.effectiveQualifyingStartDate,
    effectiveQualifyingEndDate: dto.effectiveQualifyingEndDate,
    openingBalanceAsOfDate: dto.openingBalanceAsOfDate,
    todayUtc: dto.todayUtc,
    baseCurrency: dto.baseCurrency as CurrencyCode,
    displayResolution: dto.displayResolution,
    qualifyingTransactionCount: dto.qualifyingTransactionCount,
    excludedHistoricalCount: dto.excludedHistoricalCount,
    totalIncomeBase: dto.totalIncomeBase,
    totalExpensesBase: dto.totalExpensesBase,
    netCashMovementBase: dto.netCashMovementBase,
    averageMonthlyExpensesBase: dto.averageMonthlyExpensesBase,
    applicableReportingMonths: dto.applicableReportingMonths,
    averageMonthlyExpensesNote: dto.averageMonthlyExpensesNote,
    displayAmounts: dto.displayAmounts
      ? {
          totalIncome: dto.displayAmounts.totalIncome,
          totalExpenses: dto.displayAmounts.totalExpenses,
          netCashMovement: dto.displayAmounts.netCashMovement,
          averageMonthlyExpenses: dto.displayAmounts.averageMonthlyExpenses,
        }
      : null,
    spendingComparison: {
      applicable: dto.spendingComparison.applicable,
      currentPeriodStart: dto.spendingComparison.currentPeriodStart,
      currentPeriodEnd: dto.spendingComparison.currentPeriodEnd,
      currentPeriodExpensesBase: dto.spendingComparison.currentPeriodExpensesBase,
      previousPeriodStart: dto.spendingComparison.previousPeriodStart,
      previousPeriodEnd: dto.spendingComparison.previousPeriodEnd,
      previousPeriodExpensesBase: dto.spendingComparison.previousPeriodExpensesBase,
      absoluteChangeBase: dto.spendingComparison.absoluteChangeBase,
      percentageChange: dto.spendingComparison.percentageChange,
      baselineStatus: dto.spendingComparison.baselineStatus as ComparisonBaselineStatus,
      comparisonLabel: dto.spendingComparison.comparisonLabel,
      displayAmounts: dto.spendingComparison.displayAmounts
        ? {
            currentPeriodExpenses: dto.spendingComparison.displayAmounts.currentPeriodExpenses,
            previousPeriodExpenses: dto.spendingComparison.displayAmounts.previousPeriodExpenses,
            absoluteChange: dto.spendingComparison.displayAmounts.absoluteChange,
          }
        : null,
    },
  };
}

export function mapAnalyticsTrendsDto(
  dto: AnalyticsTrendsResponse
): AnalyticsTrendsView {
  return {
    baseCurrency: dto.baseCurrency as CurrencyCode,
    displayResolution: dto.displayResolution,
    requestedGroupBy: dto.requestedGroupBy as AnalyticsGroupByOption,
    comparisonGranularity: dto.comparisonGranularity,
    comparisonSeries: dto.comparisonSeries.map((bucket) => ({
      periodKey: bucket.periodKey,
      label: bucket.label,
      startDate: bucket.startDate,
      endDate: bucket.endDate,
      incomeBase: bucket.incomeBase,
      expenseBase: bucket.expenseBase,
      netMovementBase: bucket.netMovementBase,
      transactionCount: bucket.transactionCount,
      displayAmounts: bucket.displayAmounts
        ? {
            income: bucket.displayAmounts.income,
            expense: bucket.displayAmounts.expense,
            netMovement: bucket.displayAmounts.netMovement,
          }
        : null,
    })),
    monthlyTrends: dto.monthlyTrends.map((month) => ({
      monthKey: month.monthKey,
      label: month.label,
      year: month.year,
      month: month.month,
      incomeBase: month.incomeBase,
      expenseBase: month.expenseBase,
      netMovementBase: month.netMovementBase,
      transactionCount: month.transactionCount,
      displayAmounts: month.displayAmounts
        ? {
            income: month.displayAmounts.income,
            expense: month.displayAmounts.expense,
            netMovement: month.displayAmounts.netMovement,
          }
        : null,
    })),
  };
}

export function mapAnalyticsCategoriesDto(
  dto: AnalyticsCategoryBreakdownResponse
): AnalyticsCategoriesView {
  const mapItem = (item: AnalyticsCategoryBreakdownResponse['breakdown'][number]) => ({
    rank: item.rank,
    categoryId: String(item.categoryId),
    categoryName: item.categoryName,
    systemDefault: Boolean(item.systemDefault),
    totalAmountBase: item.totalAmountBase,
    displayAmount: item.displayAmount,
    transactionCount: item.transactionCount,
    percentageShare: item.percentageShare,
  });

  return {
    baseCurrency: dto.baseCurrency as CurrencyCode,
    displayResolution: dto.displayResolution,
    totalQualifyingExpensesBase: dto.totalQualifyingExpensesBase,
    displayTotalQualifyingExpenses: dto.displayTotalQualifyingExpenses,
    totalExpenseTransactionCount: dto.totalExpenseTransactionCount,
    categoriesWithSpendingCount: dto.categoriesWithSpendingCount,
    breakdown: dto.breakdown.map(mapItem),
    highestSpendingCategories: dto.highestSpendingCategories.map(mapItem),
  };
}

/**
 * Computes a clamped [0..1] visual scale ratio from exact BigInt minor units
 * strictly for SVG chart pixel geometry. Monetary totals themselves remain backend BigDecimal strings.
 */
export function computeDecimalVisualRatio(
  value: string,
  maxValue: string,
  minorUnitDigits: number
): number {
  const valUnits = toMinorUnits(value, minorUnitDigits);
  const maxUnits = toMinorUnits(maxValue, minorUnitDigits);
  if (maxUnits <= 0n || valUnits <= 0n) {
    return 0;
  }
  if (valUnits >= maxUnits) {
    return 1;
  }
  const scaledTenThousandths = (valUnits * 10000n) / maxUnits;
  return Number(scaledTenThousandths) / 10000;
}

/**
 * Finds the maximum BigInt minor unit value across an array of decimal strings and returns
 * the matching original decimal string (or '0' if empty / non-positive).
 */
export function findMaxPositiveDecimalString(
  values: ReadonlyArray<string>,
  minorUnitDigits: number
): string {
  let maxUnits = 0n;
  let maxStr = '0';
  for (const val of values) {
    const units = toMinorUnits(val, minorUnitDigits);
    if (units > maxUnits) {
      maxUnits = units;
      maxStr = val;
    }
  }
  return maxStr;
}

/**
 * Computes absolute magnitude max across signed BigDecimal strings for zero-centered SVG charts.
 */
export function findMaxAbsDecimalString(
  values: ReadonlyArray<string>,
  minorUnitDigits: number
): string {
  let maxAbs = 0n;
  let best = '0';
  for (const val of values) {
    const units = toMinorUnits(val, minorUnitDigits);
    const abs = units < 0n ? -units : units;
    if (abs > maxAbs) {
      maxAbs = abs;
      best = abs.toString();
      if (minorUnitDigits > 0) {
        const padded = best.padStart(minorUnitDigits + 1, '0');
        best = `${padded.slice(0, padded.length - minorUnitDigits)}.${padded.slice(padded.length - minorUnitDigits)}`;
      }
    }
  }
  return best;
}

export interface MappedAnalyticsApiError {
  readonly code: string | null;
  readonly message: string;
  readonly isRetryable: boolean;
}

export function mapAnalyticsApiError(
  error: unknown,
  fallbackMessage = 'Unable to load expense analytics right now.'
): MappedAnalyticsApiError {
  if (!isApiError(error)) {
    return {
      code: null,
      message: error instanceof Error && error.message ? error.message : fallbackMessage,
      isRetryable: true,
    };
  }

  let message = error.message || fallbackMessage;
  if (error.errorCode === 'INVALID_DATE_RANGE') {
    message = 'Check your custom start and end dates. Start date must be on or before end date.';
  } else if (error.errorCode === 'INVALID_GROUP_BY') {
    message = 'Daily grouping supports up to 366 days; switch to Monthly grouping for multi-year spans.';
  } else if (error.errorCode === 'BUSINESS_NOT_ONBOARDED') {
    message = 'Complete business onboarding before viewing expense analytics.';
  } else if (error.kind === 'NETWORK_ERROR' || error.kind === 'TIMEOUT_ERROR') {
    message = 'Could not reach the ExFlow server. Check your connection and try again.';
  }

  return {
    code: error.errorCode || null,
    message,
    isRetryable: error.isRetryable || error.status === null || error.status >= 500,
  };
}
