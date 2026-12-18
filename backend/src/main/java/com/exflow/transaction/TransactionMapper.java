package com.exflow.transaction;

import com.exflow.common.currency.CurrencyDefinition;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolution;
import com.exflow.common.currency.DisplayCurrencyResolver;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

@Component
public class TransactionMapper {

    private static final int EXCHANGE_RATE_SCALE = 8;

    private final CurrencyRegistry currencyRegistry;
    private final DisplayCurrencyResolver displayCurrencyResolver;

    public TransactionMapper(
            CurrencyRegistry currencyRegistry,
            DisplayCurrencyResolver displayCurrencyResolver
    ) {
        this.currencyRegistry = currencyRegistry;
        this.displayCurrencyResolver = displayCurrencyResolver;
    }

    public TransactionDetailResponse toDetailResponse(
            Transaction tx,
            LocalDate openingBalanceAsOfDate,
            DisplayCurrencyResolution resolution
    ) {
        boolean countsTowardBalance = tx.getTransactionDate().isAfter(openingBalanceAsOfDate);
        boolean isPaymentLinked = !tx.isDirectOrigin();
        BigDecimal displayAmount = resolution.conversionApplied()
                ? displayCurrencyResolver.resolveAmountForDisplay(tx.getAmountBase(), resolution)
                : null;

        TransactionDetailResponse.LinkedObligationSummary linkedObligation = isPaymentLinked
                ? new TransactionDetailResponse.LinkedObligationSummary(
                tx.getSourceObligationType(),
                tx.getSourceObligationId(),
                tx.getSourcePaymentId()
        )
                : null;

        return new TransactionDetailResponse(
                tx.getId(),
                tx.getDescription(),
                tx.getType(),
                tx.getCategory().getId(),
                tx.getCategory().getName(),
                tx.getTransactionDate(),
                scaleOriginalAmount(tx),
                tx.getOriginalCurrency(),
                tx.getExchangeRateToBase().setScale(EXCHANGE_RATE_SCALE, RoundingMode.UNNECESSARY),
                tx.getExchangeRateSource(),
                tx.getExchangeRateCapturedAt(),
                scaleBaseAmount(tx),
                tx.getBaseCurrency(),
                !countsTowardBalance,
                countsTowardBalance,
                tx.getOriginType(),
                isPaymentLinked,
                linkedObligation,
                resolution,
                displayAmount,
                tx.getCreatedAt(),
                tx.getUpdatedAt()
        );
    }

    public TransactionSummaryItemResponse toSummaryItemResponse(
            Transaction tx,
            LocalDate openingBalanceAsOfDate,
            DisplayCurrencyResolution resolution
    ) {
        boolean countsTowardBalance = tx.getTransactionDate().isAfter(openingBalanceAsOfDate);
        BigDecimal displayAmount = resolution.conversionApplied()
                ? displayCurrencyResolver.resolveAmountForDisplay(tx.getAmountBase(), resolution)
                : null;

        return new TransactionSummaryItemResponse(
                tx.getId(),
                tx.getDescription(),
                tx.getType(),
                tx.getCategory().getId(),
                tx.getCategory().getName(),
                tx.getTransactionDate(),
                scaleOriginalAmount(tx),
                tx.getOriginalCurrency(),
                tx.getExchangeRateToBase().setScale(EXCHANGE_RATE_SCALE, RoundingMode.UNNECESSARY),
                tx.getExchangeRateSource(),
                tx.getExchangeRateCapturedAt(),
                scaleBaseAmount(tx),
                tx.getBaseCurrency(),
                !countsTowardBalance,
                countsTowardBalance,
                tx.getOriginType(),
                !tx.isDirectOrigin(),
                displayAmount,
                tx.getCreatedAt(),
                tx.getUpdatedAt()
        );
    }

    private BigDecimal scaleOriginalAmount(Transaction tx) {
        int scale = currencyRegistry.find(tx.getOriginalCurrency())
                .map(CurrencyDefinition::minorUnitDigits)
                .orElse(2);
        return tx.getOriginalAmount().setScale(scale, RoundingMode.HALF_UP);
    }

    private BigDecimal scaleBaseAmount(Transaction tx) {
        int scale = currencyRegistry.find(tx.getBaseCurrency())
                .map(CurrencyDefinition::minorUnitDigits)
                .orElse(2);
        return tx.getAmountBase().setScale(scale, RoundingMode.HALF_UP);
    }
}
