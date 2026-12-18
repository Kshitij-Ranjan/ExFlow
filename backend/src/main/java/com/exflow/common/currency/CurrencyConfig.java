package com.exflow.common.currency;

import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.Optional;

@Configuration
public class CurrencyConfig {

    /**
     * V1 default display-rate provider: intentionally returns empty for all cross-currency
     * pairs to enforce Option 3 (Unavailable-by-Default Until Configured).
     */
    @Bean
    @ConditionalOnMissingBean(ApprovedDisplayRateProvider.class)
    public ApprovedDisplayRateProvider unavailableByDefaultDisplayRateProvider() {
        return (fromBaseCurrency, toDisplayCurrency) -> Optional.empty();
    }
}
