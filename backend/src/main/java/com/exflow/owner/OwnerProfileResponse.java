package com.exflow.owner;

public record OwnerProfileResponse(
        Long id,
        String fullName,
        String email,
        boolean onboarded,
        BusinessSummary business
) {
    public record BusinessSummary(
            Long id,
            String businessName,
            String businessType,
            String location,
            String baseCurrency,
            String displayCurrency
    ) {
    }
}
