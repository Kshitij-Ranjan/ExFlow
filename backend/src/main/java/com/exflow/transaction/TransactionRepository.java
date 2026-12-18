package com.exflow.transaction;

import com.exflow.common.finance.TransactionType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TransactionRepository extends JpaRepository<Transaction, Long>, JpaSpecificationExecutor<Transaction> {

    interface TransactionTypeAggregate {
        TransactionType getType();

        BigDecimal getTotalAmount();

        Long getRowCount();
    }

    @Override
    @EntityGraph(attributePaths = {"category"})
    Page<Transaction> findAll(Specification<Transaction> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"category"})
    Optional<Transaction> findWithCategoryByIdAndBusinessId(Long id, Long businessId);

    List<Transaction> findBySourcePaymentIdInAndBusinessId(List<Long> sourcePaymentIds, Long businessId);

    long countByBusinessId(Long businessId);

    @Query("""
            SELECT t.type AS type, SUM(t.amountBase) AS totalAmount, COUNT(t.id) AS rowCount
            FROM Transaction t
            WHERE t.business.id = :businessId
              AND t.transactionDate > :openingBalanceAsOfDate
              AND (:startDate IS NULL OR t.transactionDate >= :startDate)
              AND (:endDate IS NULL OR t.transactionDate <= :endDate)
            GROUP BY t.type
            """)
    List<TransactionTypeAggregate> aggregateQualifyingByType(
            @Param("businessId") Long businessId,
            @Param("openingBalanceAsOfDate") LocalDate openingBalanceAsOfDate,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );
}
