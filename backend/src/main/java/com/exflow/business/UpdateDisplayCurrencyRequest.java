package com.exflow.business;

import com.exflow.validation.SupportedBaseCurrency;
import jakarta.validation.constraints.NotBlank;

public record UpdateDisplayCurrencyRequest(
        @NotBlank(message = "displayCurrency is required.")
        @SupportedBaseCurrency(
                errorCode = "UNSUPPORTED_DISPLAY_CURRENCY",
                message = "Must be a supported ExFlow display currency (INR, USD, EUR, GBP, SGD, AED)."
        )
        String displayCurrency
) {
}
