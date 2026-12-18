package com.exflow.common.currency;

import java.util.Optional;

/**
 * Extensibility boundary for Option 3 Display Currency resolution.
 * In V1, the default bean always returns empty so non-base display currencies
 * remain unavailable until an approved provider is explicitly configured.
 */
@FunctionalInterface
public interface ApprovedDisplayRateProvider {

    Optional<ApprovedDisplayRate> findRate(String fromBaseCurrency, String toDisplayCurrency);
}
