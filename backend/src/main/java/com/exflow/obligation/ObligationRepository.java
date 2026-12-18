package com.exflow.obligation;

import com.exflow.transaction.SourceObligationType;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ObligationRepository extends JpaRepository<Obligation, Long>, JpaSpecificationExecutor<Obligation> {

    interface CurrencySummaryProjection {
        String getCurrency();

        BigDecimal getTotalOriginal();

        BigDecimal getTotalSettled();

        BigDecimal getTotalOutstanding();

        BigDecimal getOverdueOutstanding();

        Long getTotalCount();

        Long getOpenCount();

        Long getOverdueCount();
    }

    Optional<Obligation> findByIdAndBusinessIdAndObligationType(
            Long id,
            Long businessId,
            SourceObligationType obligationType
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT o
            FROM Obligation o
            WHERE o.id = :id
              AND o.business.id = :businessId
              AND o.obligationType = :obligationType
            """)
    Optional<Obligation> findLockedByIdAndBusinessIdAndObligationType(
            @Param("id") Long id,
            @Param("businessId") Long businessId,
            @Param("obligationType") SourceObligationType obligationType
    );

    @Query("""
            SELECT o.currency AS currency,
                   COALESCE(SUM(CASE WHEN o.status <> com.exflow.obligation.ObligationStatus.CANCELLED THEN o.originalAmount ELSE 0 END), 0) AS totalOriginal,
                   COALESCE(SUM(CASE WHEN o.status <> com.exflow.obligation.ObligationStatus.CANCELLED THEN o.settledAmount ELSE 0 END), 0) AS totalSettled,
                   COALESCE(SUM(CASE WHEN o.status IN (com.exflow.obligation.ObligationStatus.OPEN, com.exflow.obligation.ObligationStatus.PARTIALLY_PAID) THEN o.outstandingAmount ELSE 0 END), 0) AS totalOutstanding,
                   COALESCE(SUM(CASE WHEN o.status IN (com.exflow.obligation.ObligationStatus.OPEN, com.exflow.obligation.ObligationStatus.PARTIALLY_PAID) AND o.dueDate < :todayUtc THEN o.outstandingAmount ELSE 0 END), 0) AS overdueOutstanding,
                   COUNT(o.id) AS totalCount,
                   SUM(CASE WHEN o.status IN (com.exflow.obligation.ObligationStatus.OPEN, com.exflow.obligation.ObligationStatus.PARTIALLY_PAID) THEN 1 ELSE 0 END) AS openCount,
                   SUM(CASE WHEN o.status IN (com.exflow.obligation.ObligationStatus.OPEN, com.exflow.obligation.ObligationStatus.PARTIALLY_PAID) AND o.dueDate < :todayUtc THEN 1 ELSE 0 END) AS overdueCount
            FROM Obligation o
            WHERE o.business.id = :businessId
              AND o.obligationType = :obligationType
            GROUP BY o.currency
            ORDER BY o.currency ASC
            """)
    List<CurrencySummaryProjection> summarizeByCurrency(
            @Param("businessId") Long businessId,
            @Param("obligationType") SourceObligationType obligationType,
            @Param("todayUtc") LocalDate todayUtc
    );
}
