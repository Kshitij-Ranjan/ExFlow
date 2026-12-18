package com.exflow.obligation;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ReverseObligationPaymentRequest(
        @NotNull(message = "Reversal date is required.")
        LocalDate reversalDate,

        @NotBlank(message = "Reversal reason is required.")
        @Size(max = 200, message = "Reversal reason must be at most 200 characters.")
        String reversalReason,

        Long categoryId,

        @Size(max = 80, message = "Reference must be at most 80 characters.")
        String reference,

        @Size(max = 300, message = "Notes must be at most 300 characters.")
        String notes
) {
}
