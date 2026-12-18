package com.exflow.business;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateBusinessProfileRequest(
        @NotBlank(message = "Business name is required.")
        @Size(max = 150, message = "Business name must be at most 150 characters.")
        String businessName,

        @NotBlank(message = "Business type is required.")
        @Size(max = 80, message = "Business type must be at most 80 characters.")
        String businessType,

        @NotBlank(message = "Business location is required.")
        @Size(max = 150, message = "Business location must be at most 150 characters.")
        String location
) {
    public UpdateBusinessProfileRequest {
        if (businessName != null) businessName = businessName.trim();
        if (businessType != null) businessType = businessType.trim();
        if (location != null) location = location.trim();
    }
}
