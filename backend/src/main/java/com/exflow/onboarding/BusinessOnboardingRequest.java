package com.exflow.onboarding;

import com.exflow.validation.SupportedBaseCurrency;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record BusinessOnboardingRequest(
        @NotBlank(message = "Business name is required.")
        @Size(max = 150, message = "Business name must be at most 150 characters.")
        String businessName,

        @NotBlank(message = "Business type is required.")
        @Size(max = 80, message = "Business type must be at most 80 characters.")
        String businessType,

        @NotBlank(message = "Business location is required.")
        @Size(max = 150, message = "Business location must be at most 150 characters.")
        String location,

        @NotBlank(message = "Base currency is required.")
        @SupportedBaseCurrency(
                errorCode = "UNSUPPORTED_BASE_CURRENCY",
                message = "Must be a supported ExFlow base currency (INR, USD, EUR, GBP, SGD, AED)."
        )
        String baseCurrency,

        @NotNull(message = "Opening balance amount is required.")
        BigDecimal openingBalanceAmount,

        @NotNull(message = "Opening balance effective date is required.")
        LocalDate openingBalanceDate
) {
    public BusinessOnboardingRequest {
        if (businessName != null) businessName = businessName.trim();
        if (businessType != null) businessType = businessType.trim();
        if (location != null) location = location.trim();
    }
}
