package com.exflow.common.currency;

import com.exflow.exception.ExFlowException;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CurrencyRegistryAndDisplayResolverTest {

    private final CurrencyRegistry registry = new CurrencyRegistry();

    @Test
    void separatesV1BaseSelectableCurrenciesFromBroaderIso4217Catalog() {
        assertThat(registry.getBaseSelectableCurrencies())
                .extracting(CurrencyDefinition::code)
                .containsExactly("INR", "USD", "EUR", "GBP", "SGD", "AED");

        // Foreign transaction currencies include 0-, 2-, and 3-decimal ISO 4217 currencies
        assertThat(registry.isSupportedTransactionCurrency("JPY")).isTrue();
        assertThat(registry.isSupportedBaseCurrency("JPY")).isFalse();
        assertThat(registry.isSupportedDisplayCurrency("JPY")).isFalse();
        assertThat(registry.requireTransactionCurrency("JPY", "originalCurrency").minorUnitDigits())
                .isEqualTo(0);

        assertThat(registry.isSupportedTransactionCurrency("KWD")).isTrue();
        assertThat(registry.requireTransactionCurrency("KWD", "originalCurrency").minorUnitDigits())
                .isEqualTo(3);

        assertThat(registry.isSupportedTransactionCurrency("CAD")).isTrue();
        assertThat(registry.isSupportedBaseCurrency("CAD")).isFalse();
    }

    @Test
    void rejectsArbitraryThreeLetterStringsAndInvalidCodes() {
        for (String invalid : new String[]{"XYZ", "AAA", "123", "inr", "US", "USDD", "", "   "}) {
            assertThat(registry.isSupportedBaseCurrency(invalid)).isFalse();
            assertThat(registry.isSupportedDisplayCurrency(invalid)).isFalse();
            assertThat(registry.isSupportedTransactionCurrency(invalid)).isFalse();
        }

        assertThatThrownBy(() -> registry.requireTransactionCurrency("XYZ", "originalCurrency"))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("UNSUPPORTED_TRANSACTION_CURRENCY");

        assertThatThrownBy(() -> registry.requireBaseCurrency("JPY", "baseCurrency"))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("UNSUPPORTED_BASE_CURRENCY");
    }

    @Test
    void displayCurrencyResolverMatchesBaseAndFallsBackWhenProviderUnavailable() {
        ApprovedDisplayRateProvider unavailableProvider = new CurrencyConfig()
                .unavailableByDefaultDisplayRateProvider();
        DisplayCurrencyResolver resolver = new DisplayCurrencyResolver(registry, unavailableProvider);

        // Matched currency
        DisplayCurrencyResolution matched = resolver.resolve("INR", "INR");
        assertThat(matched.status()).isEqualTo(DisplayCurrencyResolution.Status.MATCHED);
        assertThat(matched.effectiveCurrency()).isEqualTo("INR");
        assertThat(matched.conversionApplied()).isFalse();
        assertThat(resolver.resolveAmountForDisplay(new BigDecimal("492350.0000"), matched))
                .isEqualByComparingTo("492350.00");

        // Blank display preference falls back cleanly to base currency
        DisplayCurrencyResolution defaulted = resolver.resolve("INR", null);
        assertThat(defaulted.status()).isEqualTo(DisplayCurrencyResolution.Status.MATCHED);

        // Non-base display currency under Option 3 returns UNAVAILABLE with stored INR retained
        DisplayCurrencyResolution unavailable = resolver.resolve("INR", "USD");
        assertThat(unavailable.status()).isEqualTo(DisplayCurrencyResolution.Status.UNAVAILABLE);
        assertThat(unavailable.requestedCurrency()).isEqualTo("USD");
        assertThat(unavailable.effectiveCurrency()).isEqualTo("INR");
        assertThat(unavailable.conversionApplied()).isFalse();
        assertThat(unavailable.rate()).isNull();
        assertThat(unavailable.unavailabilityReason()).contains("INR").contains("USD");
        assertThat(resolver.resolveAmountForDisplay(new BigDecimal("492350.0000"), unavailable))
                .isEqualByComparingTo("492350.00");

        // Rejects non-displayable currency even if valid for transactions
        assertThatThrownBy(() -> resolver.resolve("INR", "JPY"))
                .isInstanceOf(ExFlowException.class)
                .extracting("errorCode")
                .isEqualTo("UNSUPPORTED_DISPLAY_CURRENCY");
    }

    @Test
    void displayCurrencyResolverSupportsFutureApprovedRateProviderExtension() {
        Instant captured = Instant.parse("2026-12-15T18:00:00Z");
        ApprovedDisplayRateProvider customProvider = (from, to) -> Optional.of(
                new ApprovedDisplayRate(from, to, new BigDecimal("0.01200000"), "TEST_PROVIDER", captured)
        );
        DisplayCurrencyResolver resolver = new DisplayCurrencyResolver(registry, customProvider);

        DisplayCurrencyResolution converted = resolver.resolve("INR", "USD");
        assertThat(converted.status()).isEqualTo(DisplayCurrencyResolution.Status.CONVERTED);
        assertThat(converted.effectiveCurrency()).isEqualTo("USD");
        assertThat(converted.conversionApplied()).isTrue();
        assertThat(converted.source()).isEqualTo("TEST_PROVIDER");
        assertThat(converted.timestamp()).isEqualTo(captured);
        assertThat(resolver.resolveAmountForDisplay(new BigDecimal("1000.00"), converted))
                .isEqualByComparingTo("12.00");
    }

    @Test
    void springBootContextWiresUnavailableByDefaultDisplayCurrencyProvider() {
        new ApplicationContextRunner()
                .withUserConfiguration(CurrencyConfig.class, CurrencyRegistry.class, DisplayCurrencyResolver.class)
                .run(ctx -> {
                    assertThat(ctx).hasNotFailed();
                    DisplayCurrencyResolver resolver = ctx.getBean(DisplayCurrencyResolver.class);

                    DisplayCurrencyResolution res = resolver.resolve("INR", "EUR");
                    assertThat(res.status()).isEqualTo(DisplayCurrencyResolution.Status.UNAVAILABLE);
                    assertThat(res.effectiveCurrency()).isEqualTo("INR");
                    assertThat(res.conversionApplied()).isFalse();
                    assertThat(resolver.resolveAmountForDisplay(new BigDecimal("12500.5000"), res))
                            .isEqualByComparingTo("12500.50");
                });
    }
}
