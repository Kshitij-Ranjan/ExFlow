package com.exflow.analytics;

import com.exflow.common.currency.DisplayCurrencyResolution;

import java.math.BigDecimal;
import java.time.LocalDate;

public record AnalyticsOverviewResponse(
        String appliedRange,
        LocalDate appliedStartDate,
        LocalDate appliedEndDate,
        LocalDate effectiveQualifyingStartDate,
        LocalDate effectiveQualifyingEndDate,
        LocalDate openingBalanceAsOfDate,
        LocalDate todayUtc,
        String baseCurrency,
        DisplayCurrencyResolution displayResolution,
        long qualifyingTransactionCount,
        long excludedHistoricalCount,
        BigDecimal totalIncomeBase,
        BigDecimal totalExpensesBase,
        BigDecimal netCashMovementBase,
        BigDecimal averageMonthlyExpensesBase,
        int applicableReportingMonths,
        String averageMonthlyExpensesNote,
        OverviewDisplayAmounts displayAmounts,
        SpendingComparisonSummary spendingComparison
) {
    public record OverviewDisplayAmounts(
            BigDecimal totalIncome,
            BigDecimal totalExpenses,
            BigDecimal netCashMovement,
            BigDecimal averageMonthlyExpenses
    ) {
    }

    public record SpendingComparisonSummary(
            boolean applicable,
            LocalDate currentPeriodStart,
            LocalDate currentPeriodEnd,
            BigDecimal currentPeriodExpensesBase,
            LocalDate previousPeriodStart,
            LocalDate previousPeriodEnd,
            BigDecimal previousPeriodExpensesBase,
            BigDecimal absoluteChangeBase,
            BigDecimal percentageChange,
            String baselineStatus,
            String comparisonLabel,
            ComparisonDisplayAmounts displayAmounts
    ) {
    }

    public record ComparisonDisplayAmounts(
            BigDecimal currentPeriodExpenses,
            BigDecimal previousPeriodExpenses,
            BigDecimal absoluteChange
    ) {
    }
}
