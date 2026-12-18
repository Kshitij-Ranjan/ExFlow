package com.exflow.common.currency;

import java.math.BigDecimal;
import java.time.Instant;

public record DisplayCurrencyResolution(
        Status status,
        String requestedCurrency,
        String effectiveCurrency,
        boolean conversionApplied,
        BigDecimal rate,
        String source,
        Instant timestamp,
        String unavailabilityReason
) {
    public enum Status {
        MATCHED,
        UNAVAILABLE,
        CONVERTED
    }
}
