package com.exflow.transaction;

import com.exflow.common.currency.DisplayCurrencyResolution;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record TransactionPageResponse(
        List<TransactionSummaryItemResponse> items,
        long totalFilteredCount,
        long totalWorkspaceCount,
        int page,
        int size,
        int totalPages,
        TransactionSummaryResponse summary
) {
    public record TransactionSummaryResponse(
            BigDecimal totalIncomeBase,
            BigDecimal totalExpensesBase,
            BigDecimal netCashFlowBase,
            long qualifyingTransactionCount,
            LocalDate openingBalanceAsOfDate,
            LocalDate appliedStartDate,
            LocalDate appliedEndDate,
            String baseCurrency,
            DisplayCurrencyResolution displayResolution,
            DisplaySummaryAmounts displaySummary
    ) {
    }

    public record DisplaySummaryAmounts(
            BigDecimal totalIncome,
            BigDecimal totalExpenses,
            BigDecimal netCashFlow
    ) {
    }
}
