package com.exflow.validation;

import com.exflow.common.currency.CurrencyDefinition;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.config.ClockConfig;
import com.exflow.exception.ExFlowException;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MonetaryAndDateValidationTest {

    private final CurrencyRegistry registry = new CurrencyRegistry();
    private final MonetaryValidationHelper monetaryHelper = new MonetaryValidationHelper();
    private final DateValidationHelper dateHelper = new DateValidationHelper();

    record SampleCurrencyPayload(
            @SupportedBaseCurrency String baseCurrency,
            @SupportedTransactionCurrency String originalCurrency
    ) {
    }

    @Test
    void enforcesCurrencyAwareMinorUnitPrecision() {
        CurrencyDefinition jpy = registry.requireTransactionCurrency("JPY", "originalCurrency");
        CurrencyDefinition inr = registry.requireBaseCurrency("INR", "baseCurrency");
        CurrencyDefinition kwd = registry.requireTransactionCurrency("KWD", "originalCurrency");

        // JPY allows 0 decimal digits
        assertThat(monetaryHelper.validatePositiveAmount(new BigDecimal("1500"), jpy, "originalAmount"))
                .isEqualByComparingTo("1500");
        assertThatThrownBy(() -> monetaryHelper.validatePositiveAmount(new BigDecimal("1500.5"), jpy, "originalAmount"))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("INVALID_MONETARY_PRECISION");

        // KWD allows 3 decimal digits
        assertThat(monetaryHelper.validatePositiveAmount(new BigDecimal("45.125"), kwd, "originalAmount"))
                .isEqualByComparingTo("45.125");
        assertThatThrownBy(() -> monetaryHelper.validatePositiveAmount(new BigDecimal("45.1255"), kwd, "originalAmount"))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("INVALID_MONETARY_PRECISION");

        // INR allows signed opening balance up to 2 decimal places
        assertThat(monetaryHelper.validateSignedAmount(new BigDecimal("-50000.25"), inr, "openingBalanceAmount"))
                .isEqualByComparingTo("-50000.25");
        assertThat(monetaryHelper.validateSignedAmount(BigDecimal.ZERO, inr, "openingBalanceAmount"))
                .isEqualByComparingTo("0.00");
        assertThatThrownBy(() -> monetaryHelper.validateSignedAmount(new BigDecimal("10.123"), inr, "openingBalanceAmount"))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("INVALID_MONETARY_PRECISION");
    }

    @Test
    void computesHalfUpBaseAmountAndRejectsRoundingToZero() {
        CurrencyDefinition inr = registry.requireBaseCurrency("INR", "baseCurrency");

        BigDecimal rate = monetaryHelper.validateExchangeRate(new BigDecimal("84.5"), "exchangeRateToBase");
        assertThat(rate.scale()).isEqualTo(8);

        BigDecimal converted = monetaryHelper.convertToBaseCurrency(new BigDecimal("100.55"), rate, inr);
        assertThat(converted).isEqualByComparingTo("8496.48"); // 100.55 * 84.5 = 8496.475 -> 8496.48 HALF_UP

        // Reject tiny conversion that rounds to 0.00
        BigDecimal tinyRate = monetaryHelper.validateExchangeRate(new BigDecimal("0.0001"), "exchangeRateToBase");
        assertThatThrownBy(() -> monetaryHelper.convertToBaseCurrency(new BigDecimal("0.01"), tinyRate, inr))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("CONVERTED_AMOUNT_ROUNDS_TO_ZERO");
    }

    @Test
    void enforcesUtcClockAndCustomDateRangeRules() {
        Clock systemUtc = new ClockConfig().utcClock();
        assertThat(systemUtc.getZone()).isEqualTo(ZoneOffset.UTC);

        Clock fixedUtc = Clock.fixed(Instant.parse("2026-12-15T23:50:00Z"), ZoneOffset.UTC);
        LocalDate todayUtc = LocalDate.of(2026, 12, 15);

        // Today passes
        dateHelper.validatePastOrPresentUtc(
                todayUtc, fixedUtc, "INVALID_OPENING_BALANCE_DATE", "openingBalanceDate", "Future date"
        );

        // Future UTC date fails
        assertThatThrownBy(() -> dateHelper.validatePastOrPresentUtc(
                todayUtc.plusDays(1),
                fixedUtc,
                "FUTURE_TRANSACTION_DATE_NOT_ALLOWED",
                "date",
                "Future transaction date not allowed."
        ))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("FUTURE_TRANSACTION_DATE_NOT_ALLOWED");

        // Custom range requires both dates and start <= end
        assertThatThrownBy(() -> dateHelper.validateCustomDateRange(null, todayUtc))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("INVALID_DATE_RANGE");
        assertThatThrownBy(() -> dateHelper.validateCustomDateRange(todayUtc, null))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("INVALID_DATE_RANGE");
        assertThatThrownBy(() -> dateHelper.validateCustomDateRange(todayUtc, todayUtc.minusDays(1)))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("INVALID_DATE_RANGE");

        dateHelper.validateCustomDateRange(todayUtc.minusDays(5), todayUtc);
    }

    @Test
    void jakartaBeanValidatorsEnforceBaseAndTransactionCurrencyScopes() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();

            assertThat(validator.validate(new SampleCurrencyPayload("INR", "JPY"))).isEmpty();
            assertThat(validator.validate(new SampleCurrencyPayload("JPY", "USD"))).hasSize(1);
            assertThat(validator.validate(new SampleCurrencyPayload("XYZ", "XYZ"))).hasSize(2);
        }
    }
}
