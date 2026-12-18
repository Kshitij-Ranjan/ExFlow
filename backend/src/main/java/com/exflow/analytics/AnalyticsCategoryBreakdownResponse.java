package com.exflow.analytics;

import com.exflow.common.currency.DisplayCurrencyResolution;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record AnalyticsCategoryBreakdownResponse(
        String appliedRange,
        LocalDate appliedStartDate,
        LocalDate appliedEndDate,
        LocalDate effectiveQualifyingStartDate,
        LocalDate effectiveQualifyingEndDate,
        LocalDate openingBalanceAsOfDate,
        String baseCurrency,
        DisplayCurrencyResolution displayResolution,
        BigDecimal totalQualifyingExpensesBase,
        BigDecimal displayTotalQualifyingExpenses,
        long totalExpenseTransactionCount,
        int categoriesWithSpendingCount,
        List<CategorySpendItem> breakdown,
        List<CategorySpendItem> highestSpendingCategories
) {
    public record CategorySpendItem(
            int rank,
            Long categoryId,
            String categoryName,
            boolean systemDefault,
            BigDecimal totalAmountBase,
            BigDecimal displayAmount,
            long transactionCount,
            BigDecimal percentageShare
    ) {
    }
}
