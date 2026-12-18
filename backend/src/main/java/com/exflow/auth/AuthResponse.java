package com.exflow.auth;

import com.exflow.owner.OwnerProfileResponse;

public record AuthResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        OwnerProfileResponse owner
) {
}
