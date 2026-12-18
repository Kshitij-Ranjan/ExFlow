package com.exflow.transaction;

import com.exflow.common.finance.TransactionType;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record TransactionSummaryItemResponse(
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
        BigDecimal displayAmount,
        Instant createdAt,
        Instant updatedAt
) {
}
