package com.exflow.common.currency;

/**
 * Authoritative metadata for an ISO 4217 currency within ExFlow's V1 registry.
 */
public record CurrencyDefinition(
        String code,
        String displayName,
        int minorUnitDigits,
        boolean baseSelectable,
        boolean transactionSelectable
) {
}
