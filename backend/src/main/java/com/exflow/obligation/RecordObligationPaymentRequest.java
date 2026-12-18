package com.exflow.obligation;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record RecordObligationPaymentRequest(
        @NotNull(message = "Payment amount is required.")
        BigDecimal paymentAmount,

        @NotNull(message = "Payment date is required.")
        LocalDate paymentDate,

        BigDecimal exchangeRateToBase,

        Long categoryId,

        @Size(max = 80, message = "Reference must be at most 80 characters.")
        String reference,

        @Size(max = 300, message = "Notes must be at most 300 characters.")
        String notes
) {
}
