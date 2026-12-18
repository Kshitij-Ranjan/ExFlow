package com.exflow.owner;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateOwnerProfileRequest(
        @NotBlank(message = "Full name is required.")
        @Size(max = 120, message = "Full name must be at most 120 characters.")
        String fullName
) {
    public UpdateOwnerProfileRequest {
        if (fullName != null) {
            fullName = fullName.trim();
        }
    }
}
