package com.exflow.business;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record BusinessConfigurationResponse(
        Long businessId,
        String businessName,
        String businessType,
        String location,
        String baseCurrency,
        String displayCurrency,
        OpeningBalanceSummary openingBalance,
        Instant onboardedAt
) {
    public record OpeningBalanceSummary(
            BigDecimal amount,
            String currency,
            LocalDate asOfDate
    ) {
    }
}
