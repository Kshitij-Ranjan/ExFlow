package com.exflow.category;

import com.exflow.common.finance.TransactionType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TransactionCategoryRepository extends JpaRepository<TransactionCategory, Long> {

    List<TransactionCategory> findByBusinessIdOrderByTypeAscSystemDefaultDescNameAscIdAsc(Long businessId);

    List<TransactionCategory> findByBusinessIdAndTypeOrderBySystemDefaultDescNameAscIdAsc(
            Long businessId,
            TransactionType type
    );

    Optional<TransactionCategory> findFirstByBusinessIdAndTypeAndNormalizedNameOrderBySystemDefaultDescIdAsc(
            Long businessId,
            TransactionType type,
            String normalizedName
    );

    Optional<TransactionCategory> findByIdAndBusinessId(Long id, Long businessId);

    boolean existsByBusinessId(Long businessId);

    boolean existsByBusinessIdAndTypeAndNormalizedName(
            Long businessId,
            TransactionType type,
            String normalizedName
    );
}
