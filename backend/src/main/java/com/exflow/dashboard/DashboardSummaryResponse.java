package com.exflow.dashboard;

import com.exflow.common.currency.DisplayCurrencyResolution;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DashboardSummaryResponse(
        String ownerName,
        String businessName,
        String businessType,
        String baseCurrency,
        BigDecimal openingBalanceBase,
        LocalDate openingBalanceAsOfDate,
        BigDecimal calculatedBalanceBase,
        BigDecimal currentMonthExpensesBase,
        String currentMonthLabel,
        DisplayCurrencyResolution displayResolution,
        DashboardDisplayAmounts displayAmounts
) {
    public record DashboardDisplayAmounts(
            BigDecimal calculatedBalance,
            BigDecimal currentMonthExpenses
    ) {
    }
}
