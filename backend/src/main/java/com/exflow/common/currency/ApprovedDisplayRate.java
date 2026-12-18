package com.exflow.common.currency;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Approved exchange-rate record supplied by a future configured display-rate provider.
 */
public record ApprovedDisplayRate(
        String fromCurrency,
        String toCurrency,
        BigDecimal rate,
        String source,
        Instant timestamp
) {
}
