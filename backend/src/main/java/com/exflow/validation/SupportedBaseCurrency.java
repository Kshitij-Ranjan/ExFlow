package com.exflow.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

@Documented
@Constraint(validatedBy = SupportedBaseCurrencyValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
public @interface SupportedBaseCurrency {

    String message() default "Must be a supported ExFlow base/display currency (INR, USD, EUR, GBP, SGD, AED).";

    String errorCode() default "UNSUPPORTED_BASE_CURRENCY";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
