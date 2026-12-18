package com.exflow.validation;

import com.exflow.common.currency.CurrencyRegistry;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import org.springframework.beans.factory.annotation.Autowired;

public class SupportedTransactionCurrencyValidator
        implements ConstraintValidator<SupportedTransactionCurrency, String> {

    private final CurrencyRegistry currencyRegistry;

    @Autowired
    public SupportedTransactionCurrencyValidator(CurrencyRegistry currencyRegistry) {
        this.currencyRegistry = currencyRegistry;
    }

    public SupportedTransactionCurrencyValidator() {
        this.currencyRegistry = new CurrencyRegistry();
    }

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) {
            return true; // Let @NotBlank enforce presence cleanly
        }
        return currencyRegistry.isSupportedTransactionCurrency(value);
    }
}
