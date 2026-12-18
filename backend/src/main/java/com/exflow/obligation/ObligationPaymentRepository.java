package com.exflow.obligation;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface ObligationPaymentRepository extends JpaRepository<ObligationPayment, Long> {

    @EntityGraph(attributePaths = {"category"})
    List<ObligationPayment> findByObligationIdAndBusinessIdOrderByPaymentDateDescIdDesc(
            Long obligationId,
            Long businessId
    );

    @EntityGraph(attributePaths = {"category"})
    Optional<ObligationPayment> findWithCategoryByIdAndObligationIdAndBusinessId(
            Long id,
            Long obligationId,
            Long businessId
    );

    long countByObligationIdAndBusinessId(Long obligationId, Long businessId);

    @Query("""
            SELECT COALESCE(
                SUM(CASE WHEN p.entryType = com.exflow.obligation.ObligationPaymentEntryType.SETTLEMENT
                         THEN p.paymentAmount
                         ELSE -p.paymentAmount END),
                0
            )
            FROM ObligationPayment p
            WHERE p.obligation.id = :obligationId
              AND p.business.id = :businessId
            """)
    BigDecimal computeNetSettledAmount(
            @Param("obligationId") Long obligationId,
            @Param("businessId") Long businessId
    );
}
