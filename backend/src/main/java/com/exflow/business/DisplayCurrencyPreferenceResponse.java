package com.exflow.business;

import com.exflow.common.currency.DisplayCurrencyResolution;

public record DisplayCurrencyPreferenceResponse(
        String baseCurrency,
        String displayCurrency,
        DisplayCurrencyResolution displayResolution
) {
}
