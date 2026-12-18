package com.exflow.obligation;

import com.exflow.transaction.SourceObligationType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class ObligationSpecifications {

    private ObligationSpecifications() {
    }

    public static Specification<Obligation> buildFilter(
            Long businessId,
            SourceObligationType obligationType,
            ObligationStatus statusFilter,
            boolean overdueOnly,
            LocalDate todayUtc,
            LocalDate startDate,
            LocalDate endDate,
            String search
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("business").get("id"), businessId));
            predicates.add(cb.equal(root.get("obligationType"), obligationType));

            if (statusFilter != null) {
                predicates.add(cb.equal(root.get("status"), statusFilter));
            }
            if (overdueOnly) {
                predicates.add(root.get("status").in(ObligationStatus.OPEN, ObligationStatus.PARTIALLY_PAID));
                predicates.add(cb.greaterThan(root.get("outstandingAmount"), java.math.BigDecimal.ZERO));
                predicates.add(cb.lessThan(root.get("dueDate"), todayUtc));
            }
            if (startDate != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("issueDate"), startDate));
            }
            if (endDate != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("issueDate"), endDate));
            }
            if (search != null && !search.isBlank()) {
                String escaped = escapeLike(search.trim().toLowerCase(Locale.ROOT));
                String likePattern = "%" + escaped + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("counterpartyName")), likePattern, '\\'),
                        cb.like(cb.lower(root.get("description")), likePattern, '\\'),
                        cb.like(cb.lower(cb.coalesce(root.get("referenceNumber"), "")), likePattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static String escapeLike(String input) {
        return input
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }
}
