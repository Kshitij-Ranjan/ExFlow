package com.exflow.transaction;

import com.exflow.business.Business;
import com.exflow.category.TransactionCategory;
import com.exflow.common.finance.TransactionType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "transactions")
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "business_id", nullable = false)
    private Business business;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private TransactionCategory category;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "type", nullable = false, length = 16)
    private TransactionType type;

    @Column(name = "description", nullable = false, length = 160)
    private String description;

    @Column(name = "transaction_date", nullable = false)
    private LocalDate transactionDate;

    @Column(name = "original_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal originalAmount;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "original_currency", nullable = false, length = 3, columnDefinition = "char(3)")
    private String originalCurrency;

    @Column(name = "exchange_rate_to_base", nullable = false, precision = 19, scale = 8)
    private BigDecimal exchangeRateToBase;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "exchange_rate_source", nullable = false, length = 32)
    private ExchangeRateSource exchangeRateSource;

    @Column(name = "exchange_rate_captured_at", nullable = false)
    private Instant exchangeRateCapturedAt;

    @Column(name = "amount_base", nullable = false, precision = 19, scale = 4)
    private BigDecimal amountBase;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "base_currency", nullable = false, length = 3, columnDefinition = "char(3)")
    private String baseCurrency;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "origin_type", nullable = false, length = 24)
    private TransactionOriginType originType;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "source_obligation_type", length = 16)
    private SourceObligationType sourceObligationType;

    @Column(name = "source_obligation_id")
    private Long sourceObligationId;

    @Column(name = "source_payment_id")
    private Long sourcePaymentId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Transaction() {
    }

    public static Transaction createDirect(
            Business business,
            TransactionCategory category,
            TransactionType type,
            String description,
            LocalDate transactionDate,
            BigDecimal originalAmount,
            String originalCurrency,
            BigDecimal exchangeRateToBase,
            ExchangeRateSource exchangeRateSource,
            Instant exchangeRateCapturedAt,
            BigDecimal amountBase,
            String baseCurrency,
            Instant now
    ) {
        Transaction tx = new Transaction();
        tx.business = business;
        tx.category = category;
        tx.type = type;
        tx.description = description;
        tx.transactionDate = transactionDate;
        tx.originalAmount = originalAmount;
        tx.originalCurrency = originalCurrency;
        tx.exchangeRateToBase = exchangeRateToBase;
        tx.exchangeRateSource = exchangeRateSource;
        tx.exchangeRateCapturedAt = exchangeRateCapturedAt;
        tx.amountBase = amountBase;
        tx.baseCurrency = baseCurrency;
        tx.originType = TransactionOriginType.DIRECT;
        tx.createdAt = now;
        tx.updatedAt = now;
        return tx;
    }

    public static Transaction createObligationLinked(
            Business business,
            TransactionCategory category,
            TransactionType type,
            String description,
            LocalDate transactionDate,
            BigDecimal originalAmount,
            String originalCurrency,
            BigDecimal exchangeRateToBase,
            ExchangeRateSource exchangeRateSource,
            Instant exchangeRateCapturedAt,
            BigDecimal amountBase,
            String baseCurrency,
            TransactionOriginType originType,
            SourceObligationType sourceObligationType,
            Long sourceObligationId,
            Long sourcePaymentId,
            Instant now
    ) {
        if (originType == TransactionOriginType.DIRECT) {
            throw new IllegalArgumentException("createObligationLinked requires a non-DIRECT originType.");
        }
        Transaction tx = new Transaction();
        tx.business = business;
        tx.category = category;
        tx.type = type;
        tx.description = description;
        tx.transactionDate = transactionDate;
        tx.originalAmount = originalAmount;
        tx.originalCurrency = originalCurrency;
        tx.exchangeRateToBase = exchangeRateToBase;
        tx.exchangeRateSource = exchangeRateSource;
        tx.exchangeRateCapturedAt = exchangeRateCapturedAt;
        tx.amountBase = amountBase;
        tx.baseCurrency = baseCurrency;
        tx.originType = originType;
        tx.sourceObligationType = sourceObligationType;
        tx.sourceObligationId = sourceObligationId;
        tx.sourcePaymentId = sourcePaymentId;
        tx.createdAt = now;
        tx.updatedAt = now;
        return tx;
    }

    public void updateDirectDetails(
            TransactionCategory category,
            TransactionType type,
            String description,
            LocalDate transactionDate,
            BigDecimal originalAmount,
            String originalCurrency,
            BigDecimal exchangeRateToBase,
            ExchangeRateSource exchangeRateSource,
            Instant exchangeRateCapturedAt,
            BigDecimal amountBase,
            String baseCurrency,
            Instant updatedAt
    ) {
        this.category = category;
        this.type = type;
        this.description = description;
        this.transactionDate = transactionDate;
        this.originalAmount = originalAmount;
        this.originalCurrency = originalCurrency;
        this.exchangeRateToBase = exchangeRateToBase;
        this.exchangeRateSource = exchangeRateSource;
        this.exchangeRateCapturedAt = exchangeRateCapturedAt;
        this.amountBase = amountBase;
        this.baseCurrency = baseCurrency;
        this.updatedAt = updatedAt;
    }

    public boolean isDirectOrigin() {
        return originType == TransactionOriginType.DIRECT;
    }

    public Long getId() {
        return id;
    }

    public Business getBusiness() {
        return business;
    }

    public TransactionCategory getCategory() {
        return category;
    }

    public TransactionType getType() {
        return type;
    }

    public String getDescription() {
        return description;
    }

    public LocalDate getTransactionDate() {
        return transactionDate;
    }

    public BigDecimal getOriginalAmount() {
        return originalAmount;
    }

    public String getOriginalCurrency() {
        return originalCurrency;
    }

    public BigDecimal getExchangeRateToBase() {
        return exchangeRateToBase;
    }

    public ExchangeRateSource getExchangeRateSource() {
        return exchangeRateSource;
    }

    public Instant getExchangeRateCapturedAt() {
        return exchangeRateCapturedAt;
    }

    public BigDecimal getAmountBase() {
        return amountBase;
    }

    public String getBaseCurrency() {
        return baseCurrency;
    }

    public TransactionOriginType getOriginType() {
        return originType;
    }

    public SourceObligationType getSourceObligationType() {
        return sourceObligationType;
    }

    public Long getSourceObligationId() {
        return sourceObligationId;
    }

    public Long getSourcePaymentId() {
        return sourcePaymentId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
