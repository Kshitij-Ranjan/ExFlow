package com.exflow.analytics;

import com.exflow.common.currency.DisplayCurrencyResolution;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record AnalyticsTrendsResponse(
        String appliedRange,
        LocalDate appliedStartDate,
        LocalDate appliedEndDate,
        LocalDate effectiveQualifyingStartDate,
        LocalDate effectiveQualifyingEndDate,
        LocalDate openingBalanceAsOfDate,
        String baseCurrency,
        DisplayCurrencyResolution displayResolution,
        String requestedGroupBy,
        AnalyticsPeriodHelper.AggregationGranularity comparisonGranularity,
        List<TrendBucketItem> comparisonSeries,
        List<MonthlyTrendItem> monthlyTrends
) {
    public record TrendBucketItem(
            String periodKey,
            String label,
            LocalDate startDate,
            LocalDate endDate,
            BigDecimal incomeBase,
            BigDecimal expenseBase,
            BigDecimal netMovementBase,
            long transactionCount,
            TrendDisplayAmounts displayAmounts
    ) {
    }

    public record MonthlyTrendItem(
            String monthKey,
            String label,
            int year,
            int month,
            BigDecimal incomeBase,
            BigDecimal expenseBase,
            BigDecimal netMovementBase,
            long transactionCount,
            TrendDisplayAmounts displayAmounts
    ) {
    }

    public record TrendDisplayAmounts(
            BigDecimal income,
            BigDecimal expense,
            BigDecimal netMovement
    ) {
    }
}
