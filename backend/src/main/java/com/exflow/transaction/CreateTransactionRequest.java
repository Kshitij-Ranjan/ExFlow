package com.exflow.transaction;

import com.exflow.common.finance.TransactionType;
import com.exflow.validation.SupportedTransactionCurrency;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CreateTransactionRequest(
        @NotNull(message = "Transaction type is required.")
        TransactionType type,

        @NotBlank(message = "Description is required.")
        @Size(max = 160, message = "Description must be at most 160 characters.")
        String description,

        @NotNull(message = "Category ID is required.")
        Long categoryId,

        @NotNull(message = "Transaction date is required.")
        LocalDate date,

        @NotNull(message = "Original amount is required.")
        BigDecimal originalAmount,

        @NotBlank(message = "Original currency is required.")
        @SupportedTransactionCurrency
        String originalCurrency,

        BigDecimal exchangeRateToBase,

        String originType,
        Long sourceObligationId,
        Long sourcePaymentId
) implements TransactionMutationInput {
    public CreateTransactionRequest {
        if (description != null) description = description.trim();
        if (originType != null) originType = originType.trim();
    }
}
