package com.exflow.obligation;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record UpdateObligationRequest(
        @NotBlank(message = "Counterparty name is required.")
        @Size(max = 150, message = "Counterparty name must be at most 150 characters.")
        String counterpartyName,

        @NotBlank(message = "Description is required.")
        @Size(max = 160, message = "Description must be at most 160 characters.")
        String description,

        @Size(max = 80, message = "Reference number must be at most 80 characters.")
        String referenceNumber,

        @NotNull(message = "Due date is required.")
        LocalDate dueDate,

        @Size(max = 500, message = "Notes must be at most 500 characters.")
        String notes
) {
}
