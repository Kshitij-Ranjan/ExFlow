package com.exflow.common.currency;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;

/**
 * Resolves presentation-only display currency state following V1 Option 3:
 * Unavailable-by-Default Until Configured.
 *
 * <p>Never fabricates, estimates, or reuses transaction-time exchange rates.
 */
@Component
public class DisplayCurrencyResolver {

    private final CurrencyRegistry currencyRegistry;
    private final ApprovedDisplayRateProvider rateProvider;

    public DisplayCurrencyResolver(
            CurrencyRegistry currencyRegistry,
            ApprovedDisplayRateProvider rateProvider
    ) {
        this.currencyRegistry = currencyRegistry;
        this.rateProvider = rateProvider;
    }

    public DisplayCurrencyResolution resolve(String baseCurrencyCode, String requestedDisplayCurrencyCode) {
        currencyRegistry.requireBaseCurrency(baseCurrencyCode, "baseCurrency");
        String effectiveRequest = (requestedDisplayCurrencyCode == null || requestedDisplayCurrencyCode.isBlank())
                ? baseCurrencyCode
                : requestedDisplayCurrencyCode;

        currencyRegistry.requireDisplayCurrency(effectiveRequest, "displayCurrency");

        if (effectiveRequest.equals(baseCurrencyCode)) {
            return new DisplayCurrencyResolution(
                    DisplayCurrencyResolution.Status.MATCHED,
                    effectiveRequest,
                    baseCurrencyCode,
                    false,
                    null,
                    null,
                    null,
                    null
            );
        }

        Optional<ApprovedDisplayRate> approvedRate = rateProvider.findRate(baseCurrencyCode, effectiveRequest);
        if (approvedRate.isEmpty()) {
            return new DisplayCurrencyResolution(
                    DisplayCurrencyResolution.Status.UNAVAILABLE,
                    effectiveRequest,
                    baseCurrencyCode,
                    false,
                    null,
                    null,
                    null,
                    "Display conversion from " + baseCurrencyCode + " to " + effectiveRequest
                            + " is unavailable until an approved conversion provider is configured."
            );
        }

        ApprovedDisplayRate rateInfo = approvedRate.get();
        return new DisplayCurrencyResolution(
                DisplayCurrencyResolution.Status.CONVERTED,
                effectiveRequest,
                effectiveRequest,
                true,
                rateInfo.rate(),
                rateInfo.source(),
                rateInfo.timestamp(),
                null
        );
    }

    /**
     * Converts a stored base amount strictly for presentation when {@code resolution.conversionApplied()}
     * is true; otherwise returns the authoritative base amount scaled to the base currency's minor units.
     */
    public BigDecimal resolveAmountForDisplay(BigDecimal amountInBase, DisplayCurrencyResolution resolution) {
        CurrencyDefinition effectiveDef = currencyRegistry.find(resolution.effectiveCurrency())
                .orElseThrow(() -> new IllegalStateException(
                        "Effective currency missing from CurrencyRegistry: " + resolution.effectiveCurrency()
                ));

        if (!resolution.conversionApplied() || resolution.rate() == null) {
            return amountInBase.setScale(effectiveDef.minorUnitDigits(), RoundingMode.HALF_UP);
        }

        return amountInBase
                .multiply(resolution.rate())
                .setScale(effectiveDef.minorUnitDigits(), RoundingMode.HALF_UP);
    }
}
