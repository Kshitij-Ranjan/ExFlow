package com.exflow.category;

import com.exflow.common.finance.TransactionType;

import java.util.List;

/**
 * Authoritative starter category set provisioned atomically during new business onboarding.
 */
public final class DefaultCategories {

    public record StarterCategorySpec(String name, TransactionType type) {
    }

    public static final List<StarterCategorySpec> STARTER_CATEGORIES = List.of(
            new StarterCategorySpec("Sales Revenue", TransactionType.INCOME),
            new StarterCategorySpec("Service Income", TransactionType.INCOME),
            new StarterCategorySpec("Wholesale & Trade", TransactionType.INCOME),
            new StarterCategorySpec("Other Income", TransactionType.INCOME),
            new StarterCategorySpec("Inventory & Supplies", TransactionType.EXPENSE),
            new StarterCategorySpec("Rent & Utilities", TransactionType.EXPENSE),
            new StarterCategorySpec("Payroll & Wages", TransactionType.EXPENSE),
            new StarterCategorySpec("Transport & Logistics", TransactionType.EXPENSE),
            new StarterCategorySpec("Software & Tools", TransactionType.EXPENSE),
            new StarterCategorySpec("Marketing & Advertising", TransactionType.EXPENSE),
            new StarterCategorySpec("Operating Expenses", TransactionType.EXPENSE)
    );

    private DefaultCategories() {
    }
}
