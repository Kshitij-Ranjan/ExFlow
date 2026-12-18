package com.exflow.validation;

import com.exflow.common.currency.CurrencyDefinition;
import com.exflow.exception.ApiErrorResponse;
import com.exflow.exception.ExFlowException;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * Currency-aware monetary precision validator and authoritative server-side FX converter
 * enforcing DECIMAL(19,4) amount bounds, DECIMAL(19,8) rate bounds, and RoundingMode.HALF_UP.
 */
@Component
public class MonetaryValidationHelper {

    public static final int MAX_MONETARY_INTEGER_DIGITS = 15;
    public static final int MAX_RATE_INTEGER_DIGITS = 11;
    public static final int MAX_RATE_FRACTION_DIGITS = 8;

    /**
     * Validates a positive transaction amount against the currency's ISO 4217 minor-unit digits
     * and DECIMAL(19,4) integer digit bounds.
     */
    public BigDecimal validatePositiveAmount(
            BigDecimal amount,
            CurrencyDefinition currency,
            String fieldName
    ) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "Monetary amount must be greater than zero.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(fieldName, "Must be greater than zero."))
            );
        }
        return normalizeScaleForCurrency(amount, currency, fieldName);
    }

    /**
     * Validates a signed opening balance (negative, zero, or positive) against the configured
     * business base currency's minor-unit digits.
     */
    public BigDecimal validateSignedAmount(
            BigDecimal amount,
            CurrencyDefinition baseCurrency,
            String fieldName
    ) {
        if (amount == null) {
            throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "Opening balance amount is required.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(fieldName, "Opening balance amount is required."))
            );
        }
        return normalizeScaleForCurrency(amount, baseCurrency, fieldName);
    }

    /**
     * Validates an owner-supplied FX rate (1 unit Original Currency = X units Base Currency)
     * with scale 0..8 matching DECIMAL(19,8).
     */
    public BigDecimal validateExchangeRate(BigDecimal rate, String fieldName) {
        if (rate == null || rate.compareTo(BigDecimal.ZERO) <= 0) {
            throw ExFlowException.badRequest(
                    "INVALID_EXCHANGE_RATE",
                    "Exchange rate must be greater than zero.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(fieldName, "Must be strictly positive."))
            );
        }

        BigDecimal stripped = rate.stripTrailingZeros();
        int fractionDigits = Math.max(0, stripped.scale());
        int integerDigits = stripped.precision() - stripped.scale();

        if (fractionDigits > MAX_RATE_FRACTION_DIGITS) {
            throw ExFlowException.badRequest(
                    "INVALID_EXCHANGE_RATE",
                    "Exchange rate supports at most " + MAX_RATE_FRACTION_DIGITS + " decimal places.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(fieldName, "Maximum 8 decimal places allowed."))
            );
        }
        if (integerDigits > MAX_RATE_INTEGER_DIGITS) {
            throw ExFlowException.badRequest(
                    "INVALID_EXCHANGE_RATE",
                    "Exchange rate exceeds maximum supported integer digits.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(fieldName, "Maximum 11 integer digits allowed."))
            );
        }

        return rate.setScale(MAX_RATE_FRACTION_DIGITS, RoundingMode.UNNECESSARY);
    }

    /**
     * Converts {@code originalAmount} using {@code exchangeRateToBase} (`1 Original = X Base`)
     * rounded with {@link RoundingMode#HALF_UP} to the base currency's minor-unit digits.
     * Rejects tiny positive conversions that round to zero.
     */
    public BigDecimal convertToBaseCurrency(
            BigDecimal originalAmount,
            BigDecimal exchangeRateToBase,
            CurrencyDefinition baseCurrency
    ) {
        BigDecimal rawBase = originalAmount.multiply(exchangeRateToBase);
        BigDecimal converted = rawBase.setScale(baseCurrency.minorUnitDigits(), RoundingMode.HALF_UP);

        if (converted.compareTo(BigDecimal.ZERO) <= 0) {
            throw ExFlowException.badRequest(
                    "CONVERTED_AMOUNT_ROUNDS_TO_ZERO",
                    "Converted base-currency amount rounds to zero at "
                            + baseCurrency.code() + " (" + baseCurrency.minorUnitDigits() + " decimal places) precision.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "originalAmount",
                            "Amount and exchange rate must produce a positive base-currency amount after rounding."
                    ))
            );
        }

        int integerDigits = converted.precision() - converted.scale();
        if (integerDigits > MAX_MONETARY_INTEGER_DIGITS) {
            throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "Converted base-currency amount exceeds DECIMAL(19,4) storage capacity.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("originalAmount", "Converted amount is too large."))
            );
        }

        return converted;
    }

    private BigDecimal normalizeScaleForCurrency(
            BigDecimal amount,
            CurrencyDefinition currency,
            String fieldName
    ) {
        BigDecimal stripped = amount.stripTrailingZeros();
        int effectiveScale = Math.max(0, stripped.scale());
        int integerDigits = stripped.compareTo(BigDecimal.ZERO) == 0
                ? 1
                : Math.max(1, stripped.precision() - stripped.scale());

        if (effectiveScale > currency.minorUnitDigits()) {
            throw ExFlowException.badRequest(
                    "INVALID_MONETARY_PRECISION",
                    "Currency " + currency.code() + " permits at most " + currency.minorUnitDigits()
                            + " decimal place(s).",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            fieldName,
                            "Maximum " + currency.minorUnitDigits() + " decimal place(s) allowed for " + currency.code() + "."
                    ))
            );
        }

        if (integerDigits > MAX_MONETARY_INTEGER_DIGITS) {
            throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "Monetary amount exceeds DECIMAL(19,4) integer digit limit.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(fieldName, "Maximum 15 integer digits allowed."))
            );
        }

        return amount.setScale(currency.minorUnitDigits(), RoundingMode.UNNECESSARY);
    }
}
