package com.exflow.transaction;

import com.exflow.common.finance.TransactionType;

import java.math.BigDecimal;
import java.time.LocalDate;

public interface TransactionMutationInput {
    TransactionType type();

    String description();

    Long categoryId();

    LocalDate date();

    BigDecimal originalAmount();

    String originalCurrency();

    BigDecimal exchangeRateToBase();

    String originType();

    Long sourceObligationId();

    Long sourcePaymentId();
}
