package com.exflow.security;

import com.exflow.exception.ExFlowException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Resolves the currently authenticated owner identity strictly from the verified JWT security context.
 */
@Component
public class CurrentOwnerAccessor {

    public AuthenticatedOwnerPrincipal requireCurrentOwner() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null
                && authentication.isAuthenticated()
                && authentication.getPrincipal() instanceof AuthenticatedOwnerPrincipal principal) {
            return principal;
        }
        throw ExFlowException.unauthorized("UNAUTHORIZED", "Authenticated owner context is required.");
    }

    public Long requireCurrentOwnerId() {
        return requireCurrentOwner().ownerId();
    }
}
