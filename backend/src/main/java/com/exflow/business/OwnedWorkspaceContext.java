package com.exflow.business;

/**
 * Authenticated owner's resolved single business workspace aggregate.
 */
public record OwnedWorkspaceContext(
        Business business,
        BusinessConfiguration configuration,
        OpeningBalance openingBalance
) {
}
