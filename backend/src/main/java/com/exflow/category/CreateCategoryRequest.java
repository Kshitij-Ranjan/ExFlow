package com.exflow.category;

import com.exflow.common.finance.TransactionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateCategoryRequest(
        @NotBlank(message = "Category name is required.")
        @Size(max = 60, message = "Category name must be at most 60 characters.")
        String name,

        @NotNull(message = "Transaction type is required.")
        TransactionType type
) {
    public CreateCategoryRequest {
        if (name != null) name = name.trim();
    }
}
