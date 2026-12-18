package com.exflow.security;

import java.io.Serializable;

/**
 * Authenticated owner identity stored inside SecurityContextHolder after JWT verification.
 */
public record AuthenticatedOwnerPrincipal(
        Long ownerId,
        String email
) implements Serializable {
}
