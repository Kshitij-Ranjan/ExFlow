package com.exflow.obligation;

import com.exflow.common.currency.DisplayCurrencyResolution;
import com.exflow.common.finance.TransactionType;
import com.exflow.transaction.ExchangeRateSource;
import com.exflow.transaction.SourceObligationType;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record ObligationDtos() {

    public record CurrencySummaryBucket(
            String currency,
            BigDecimal totalOriginal,
            BigDecimal totalSettled,
            BigDecimal totalOutstanding,
            BigDecimal overdueOutstanding,
            long totalCount,
            long openCount,
            long overdueCount
    ) {
    }

    public record ObligationSummaryResponse(
            SourceObligationType obligationType,
            String baseCurrency,
            DisplayCurrencyResolution displayResolution,
            BigDecimal totalOriginalBaseCurrencyOnly,
            BigDecimal totalSettledBaseCurrencyOnly,
            BigDecimal totalOutstandingBaseCurrencyOnly,
            BigDecimal overdueOutstandingBaseCurrencyOnly,
            long totalCount,
            long openCount,
            long overdueCount,
            List<CurrencySummaryBucket> currencyBreakdowns
    ) {
    }

    public record ObligationItemResponse(
            Long id,
            SourceObligationType obligationType,
            String counterpartyName,
            String description,
            String referenceNumber,
            BigDecimal originalAmount,
            BigDecimal settledAmount,
            BigDecimal outstandingAmount,
            String currency,
            LocalDate issueDate,
            LocalDate dueDate,
            ObligationStatus status,
            boolean overdue,
            long paymentCount,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record ObligationPageResponse(
            List<ObligationItemResponse> items,
            long totalFilteredCount,
            long totalWorkspaceCount,
            int page,
            int size,
            int totalPages,
            ObligationSummaryResponse summary
    ) {
    }

    public record ObligationPaymentItemResponse(
            Long id,
            Long obligationId,
            SourceObligationType obligationType,
            ObligationPaymentEntryType entryType,
            TransactionType transactionType,
            Long reversedPaymentId,
            BigDecimal paymentAmount,
            String paymentCurrency,
            LocalDate paymentDate,
            BigDecimal exchangeRateToBase,
            ExchangeRateSource exchangeRateSource,
            Instant exchangeRateCapturedAt,
            BigDecimal amountBase,
            String baseCurrency,
            Long categoryId,
            String categoryName,
            String reference,
            String notes,
            boolean reversed,
            Instant reversedAt,
            String reversalReason,
            boolean historicalBeforeOpeningBalance,
            boolean countsTowardBalance,
            Long linkedTransactionId,
            DisplayCurrencyResolution displayResolution,
            BigDecimal displayAmount,
            Instant createdAt
    ) {
    }

    public record ObligationDetailResponse(
            Long id,
            SourceObligationType obligationType,
            String counterpartyName,
            String description,
            String referenceNumber,
            String notes,
            BigDecimal originalAmount,
            BigDecimal settledAmount,
            BigDecimal outstandingAmount,
            String currency,
            LocalDate issueDate,
            LocalDate dueDate,
            ObligationStatus status,
            boolean overdue,
            boolean canEdit,
            boolean canRecordPayment,
            boolean canCancel,
            Instant cancelledAt,
            String cancellationReason,
            Instant createdAt,
            Instant updatedAt,
            List<ObligationPaymentItemResponse> payments
    ) {
    }
}
