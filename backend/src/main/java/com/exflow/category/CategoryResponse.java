package com.exflow.category;

import com.exflow.common.finance.TransactionType;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;

public record CategoryResponse(
        Long id,
        String name,
        TransactionType type,
        @JsonProperty("isSystemDefault") boolean isSystemDefault,
        Instant createdAt
) {
    public static CategoryResponse from(TransactionCategory category) {
        return new CategoryResponse(
                category.getId(),
                category.getName(),
                category.getType(),
                category.isSystemDefault(),
                category.getCreatedAt()
        );
    }
}
