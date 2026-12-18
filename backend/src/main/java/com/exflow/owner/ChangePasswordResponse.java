package com.exflow.owner;

import java.time.Instant;

public record ChangePasswordResponse(
        Instant updatedAt,
        String message,
        String sessionPolicy
) {
}
