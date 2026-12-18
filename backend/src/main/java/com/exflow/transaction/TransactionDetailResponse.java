package com.exflow.transaction;

import com.exflow.common.currency.DisplayCurrencyResolution;
import com.exflow.common.finance.TransactionType;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record TransactionDetailResponse(
        Long id,
        String description,
        TransactionType type,
        Long categoryId,
        String categoryName,
        LocalDate date,
        BigDecimal originalAmount,
        String originalCurrency,
        BigDecimal exchangeRateToBase,
        ExchangeRateSource exchangeRateSource,
        Instant exchangeRateCapturedAt,
        BigDecimal amountBase,
        String baseCurrency,
        boolean historicalBeforeOpeningBalance,
        boolean countsTowardBalance,
        TransactionOriginType originType,
        @JsonProperty("isPaymentLinked") boolean isPaymentLinked,
        LinkedObligationSummary linkedObligation,
        DisplayCurrencyResolution displayResolution,
        BigDecimal displayAmount,
        Instant createdAt,
        Instant updatedAt
) {
    public record LinkedObligationSummary(
            SourceObligationType obligationType,
            Long obligationId,
            Long paymentId
    ) {
    }
}
