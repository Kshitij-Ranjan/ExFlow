package com.exflow.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

@Documented
@Constraint(validatedBy = SupportedTransactionCurrencyValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
public @interface SupportedTransactionCurrency {

    String message() default "Must be a supported active ISO 4217 uppercase currency code.";

    String errorCode() default "UNSUPPORTED_TRANSACTION_CURRENCY";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
