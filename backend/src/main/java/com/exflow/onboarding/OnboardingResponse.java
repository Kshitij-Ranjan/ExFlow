package com.exflow.onboarding;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record OnboardingResponse(
        Long businessId,
        String businessName,
        String businessType,
        String location,
        String baseCurrency,
        String displayCurrency,
        OpeningBalanceDetails openingBalance,
        Instant onboardedAt
) {
    public record OpeningBalanceDetails(
            BigDecimal amount,
            String currency,
            LocalDate asOfDate
    ) {
    }
}
