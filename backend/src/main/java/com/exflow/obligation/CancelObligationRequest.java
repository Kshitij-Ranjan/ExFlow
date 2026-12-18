package com.exflow.obligation;

import jakarta.validation.constraints.Size;

public record CancelObligationRequest(
        @Size(max = 200, message = "Cancellation reason must be at most 200 characters.")
        String cancellationReason
) {
}
