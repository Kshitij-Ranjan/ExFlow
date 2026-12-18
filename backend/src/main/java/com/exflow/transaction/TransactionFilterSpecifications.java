package com.exflow.transaction;

import com.exflow.common.finance.TransactionType;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class TransactionFilterSpecifications {

    private TransactionFilterSpecifications() {
    }

    public static Specification<Transaction> buildFilter(
            Long businessId,
            LocalDate startDate,
            LocalDate endDate,
            TransactionType typeFilter,
            Long categoryId,
            String search
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("business").get("id"), businessId));

            if (startDate != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("transactionDate"), startDate));
            }
            if (endDate != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("transactionDate"), endDate));
            }
            if (typeFilter != null) {
                predicates.add(cb.equal(root.get("type"), typeFilter));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            if (search != null && !search.isBlank()) {
                String escaped = escapeLikePattern(search.trim().toLowerCase(Locale.ROOT));
                String likePattern = "%" + escaped + "%";
                var categoryJoin = root.join("category", JoinType.INNER);
                Predicate descriptionMatch = cb.like(cb.lower(root.get("description")), likePattern, '\\');
                Predicate categoryMatch = cb.like(cb.lower(categoryJoin.get("name")), likePattern, '\\');
                predicates.add(cb.or(descriptionMatch, categoryMatch));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static String escapeLikePattern(String input) {
        return input
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }
}
