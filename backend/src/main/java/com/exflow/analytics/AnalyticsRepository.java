package com.exflow.analytics;

import com.exflow.common.finance.TransactionType;
import com.exflow.transaction.Transaction;
import com.exflow.transaction.TransactionOriginType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Database-level aggregation queries for Expense Analytics.
 * Sums stored {@code amount_base} values for qualifying transactions strictly after
 * {@code opening_balances.as_of_date} belonging to the authenticated business,
 * classifying settlement reversals accurately across periods without double counting.
 */
public interface AnalyticsRepository extends JpaRepository<Transaction, Long> {

    interface OriginTypeAggregateProjection {
        TransactionOriginType getOriginType();

        TransactionType getType();

        BigDecimal getTotalAmount();

        Long getRowCount();
    }

    interface DailyTrendProjection {
        LocalDate getBucketDate();

        TransactionOriginType getOriginType();

        TransactionType getType();

        BigDecimal getTotalAmount();

        Long getRowCount();
    }

    interface MonthlyTrendProjection {
        Integer getYearNumber();

        Integer getMonthNumber();

        TransactionOriginType getOriginType();

        TransactionType getType();

        BigDecimal getTotalAmount();

        Long getRowCount();
    }

    interface CategorySpendProjection {
        Long getCategoryId();

        String getCategoryName();

        Boolean getSystemDefault();

        BigDecimal getTotalAmount();

        Long getRowCount();
    }

    @Query("""
            SELECT t.originType AS originType,
                   t.type AS type,
                   SUM(t.amountBase) AS totalAmount,
                   COUNT(t.id) AS rowCount
            FROM Transaction t
            WHERE t.business.id = :businessId
              AND t.transactionDate > :openingBalanceAsOfDate
              AND (:startDate IS NULL OR t.transactionDate >= :startDate)
              AND (:endDate IS NULL OR t.transactionDate <= :endDate)
            GROUP BY t.originType, t.type
            """)
    List<OriginTypeAggregateProjection> aggregateQualifyingByOriginAndType(
            @Param("businessId") Long businessId,
            @Param("openingBalanceAsOfDate") LocalDate openingBalanceAsOfDate,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("""
            SELECT COUNT(t.id)
            FROM Transaction t
            WHERE t.business.id = :businessId
              AND t.transactionDate <= :openingBalanceAsOfDate
              AND (:startDate IS NULL OR t.transactionDate >= :startDate)
              AND (:endDate IS NULL OR t.transactionDate <= :endDate)
            """)
    long countExcludedHistoricalInRange(
            @Param("businessId") Long businessId,
            @Param("openingBalanceAsOfDate") LocalDate openingBalanceAsOfDate,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("""
            SELECT COALESCE(SUM(
                CASE WHEN t.originType IN (
                        com.exflow.transaction.TransactionOriginType.DIRECT,
                        com.exflow.transaction.TransactionOriginType.PAYABLE_PAYMENT
                     ) AND t.type = com.exflow.common.finance.TransactionType.EXPENSE
                     THEN t.amountBase
                     WHEN t.originType = com.exflow.transaction.TransactionOriginType.PAYABLE_REVERSAL
                     THEN -t.amountBase
                     ELSE 0 END
            ), 0)
            FROM Transaction t
            WHERE t.business.id = :businessId
              AND t.transactionDate > :openingBalanceAsOfDate
              AND t.transactionDate >= :startDate
              AND t.transactionDate <= :endDate
            """)
    BigDecimal sumQualifyingExpensesBetween(
            @Param("businessId") Long businessId,
            @Param("openingBalanceAsOfDate") LocalDate openingBalanceAsOfDate,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("""
            SELECT t.transactionDate AS bucketDate,
                   t.originType AS originType,
                   t.type AS type,
                   SUM(t.amountBase) AS totalAmount,
                   COUNT(t.id) AS rowCount
            FROM Transaction t
            WHERE t.business.id = :businessId
              AND t.transactionDate > :openingBalanceAsOfDate
              AND (:startDate IS NULL OR t.transactionDate >= :startDate)
              AND (:endDate IS NULL OR t.transactionDate <= :endDate)
            GROUP BY t.transactionDate, t.originType, t.type
            ORDER BY t.transactionDate ASC
            """)
    List<DailyTrendProjection> aggregateDailyQualifying(
            @Param("businessId") Long businessId,
            @Param("openingBalanceAsOfDate") LocalDate openingBalanceAsOfDate,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("""
            SELECT YEAR(t.transactionDate) AS yearNumber,
                   MONTH(t.transactionDate) AS monthNumber,
                   t.originType AS originType,
                   t.type AS type,
                   SUM(t.amountBase) AS totalAmount,
                   COUNT(t.id) AS rowCount
            FROM Transaction t
            WHERE t.business.id = :businessId
              AND t.transactionDate > :openingBalanceAsOfDate
              AND (:startDate IS NULL OR t.transactionDate >= :startDate)
              AND (:endDate IS NULL OR t.transactionDate <= :endDate)
            GROUP BY YEAR(t.transactionDate), MONTH(t.transactionDate), t.originType, t.type
            ORDER BY YEAR(t.transactionDate) ASC, MONTH(t.transactionDate) ASC
            """)
    List<MonthlyTrendProjection> aggregateMonthlyQualifying(
            @Param("businessId") Long businessId,
            @Param("openingBalanceAsOfDate") LocalDate openingBalanceAsOfDate,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    /**
     * Positive operating expense outflows (DIRECT EXPENSE and PAYABLE_PAYMENT);
     * excludes RECEIVABLE_REVERSAL rows so refunded customer receipts do not appear as supplier expenses.
     */
    @Query("""
            SELECT c.id AS categoryId,
                   c.name AS categoryName,
                   c.systemDefault AS systemDefault,
                   SUM(t.amountBase) AS totalAmount,
                   COUNT(t.id) AS rowCount
            FROM Transaction t
            JOIN t.category c
            WHERE t.business.id = :businessId
              AND t.type = com.exflow.common.finance.TransactionType.EXPENSE
              AND t.originType IN (
                  com.exflow.transaction.TransactionOriginType.DIRECT,
                  com.exflow.transaction.TransactionOriginType.PAYABLE_PAYMENT
              )
              AND t.transactionDate > :openingBalanceAsOfDate
              AND (:startDate IS NULL OR t.transactionDate >= :startDate)
              AND (:endDate IS NULL OR t.transactionDate <= :endDate)
            GROUP BY c.id, c.name, c.systemDefault
            ORDER BY SUM(t.amountBase) DESC, COUNT(t.id) DESC, LOWER(c.name) ASC, c.id ASC
            """)
    List<CategorySpendProjection> aggregateExpenseCategories(
            @Param("businessId") Long businessId,
            @Param("openingBalanceAsOfDate") LocalDate openingBalanceAsOfDate,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    /**
     * Offsetting expense reductions from PAYABLE_REVERSAL ledger entries, attributed back to the
     * original supplier settlement's EXPENSE category while counting on the actual reversal date.
     */
    @Query("""
            SELECT origCat.id AS categoryId,
                   origCat.name AS categoryName,
                   origCat.systemDefault AS systemDefault,
                   SUM(t.amountBase) AS totalAmount,
                   COUNT(t.id) AS rowCount
            FROM Transaction t
            JOIN com.exflow.obligation.ObligationPayment revPay ON revPay.id = t.sourcePaymentId
            JOIN com.exflow.obligation.ObligationPayment origPay ON origPay.id = revPay.reversedPaymentId
            JOIN origPay.category origCat
            WHERE t.business.id = :businessId
              AND t.originType = com.exflow.transaction.TransactionOriginType.PAYABLE_REVERSAL
              AND t.transactionDate > :openingBalanceAsOfDate
              AND (:startDate IS NULL OR t.transactionDate >= :startDate)
              AND (:endDate IS NULL OR t.transactionDate <= :endDate)
            GROUP BY origCat.id, origCat.name, origCat.systemDefault
            """)
    List<CategorySpendProjection> aggregatePayableReversalCategoryOffsets(
            @Param("businessId") Long businessId,
            @Param("openingBalanceAsOfDate") LocalDate openingBalanceAsOfDate,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );
}
