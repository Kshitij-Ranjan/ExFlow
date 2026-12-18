package com.exflow.obligation;

import com.exflow.business.Business;
import com.exflow.category.TransactionCategory;
import com.exflow.common.finance.TransactionType;
import com.exflow.transaction.ExchangeRateSource;
import com.exflow.transaction.SourceObligationType;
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
@Table(name = "obligation_payments")
public class ObligationPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "business_id", nullable = false)
    private Business business;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "obligation_id", nullable = false)
    private Obligation obligation;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "obligation_type", nullable = false, length = 16)
    private SourceObligationType obligationType;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "entry_type", nullable = false, length = 16)
    private ObligationPaymentEntryType entryType;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "transaction_type", nullable = false, length = 16)
    private TransactionType transactionType;

    @Column(name = "reversed_payment_id")
    private Long reversedPaymentId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "reversed_entry_type", length = 16)
    private ObligationPaymentEntryType reversedEntryType;

    @Column(name = "payment_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal paymentAmount;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "payment_currency", nullable = false, length = 3, columnDefinition = "char(3)")
    private String paymentCurrency;

    @Column(name = "payment_date", nullable = false)
    private LocalDate paymentDate;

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

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private TransactionCategory category;

    @Column(name = "reference", length = 80)
    private String reference;

    @Column(name = "notes", length = 300)
    private String notes;

    @Column(name = "is_reversed", nullable = false)
    private boolean reversed;

    @Column(name = "reversed_at")
    private Instant reversedAt;

    @Column(name = "reversal_reason", length = 200)
    private String reversalReason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ObligationPayment() {
    }

    public static ObligationPayment createSettlement(
            Business business,
            Obligation obligation,
            TransactionType transactionType,
            BigDecimal paymentAmount,
            String paymentCurrency,
            LocalDate paymentDate,
            BigDecimal exchangeRateToBase,
            ExchangeRateSource exchangeRateSource,
            Instant capturedAt,
            BigDecimal amountBase,
            String baseCurrency,
            TransactionCategory category,
            String reference,
            String notes,
            Instant now
    ) {
        ObligationPayment p = new ObligationPayment();
        p.business = business;
        p.obligation = obligation;
        p.obligationType = obligation.getObligationType();
        p.entryType = ObligationPaymentEntryType.SETTLEMENT;
        p.transactionType = transactionType;
        p.reversedPaymentId = null;
        p.reversedEntryType = null;
        p.paymentAmount = paymentAmount;
        p.paymentCurrency = paymentCurrency;
        p.paymentDate = paymentDate;
        p.exchangeRateToBase = exchangeRateToBase;
        p.exchangeRateSource = exchangeRateSource;
        p.exchangeRateCapturedAt = capturedAt;
        p.amountBase = amountBase;
        p.baseCurrency = baseCurrency;
        p.category = category;
        p.reference = reference;
        p.notes = notes;
        p.reversed = false;
        p.reversedAt = null;
        p.reversalReason = null;
        p.createdAt = now;
        return p;
    }

    public static ObligationPayment createReversal(
            Business business,
            Obligation obligation,
            ObligationPayment targetSettlement,
            TransactionType oppositeTransactionType,
            LocalDate reversalDate,
            Instant capturedAt,
            TransactionCategory category,
            String reference,
            String notes,
            Instant now
    ) {
        ObligationPayment p = new ObligationPayment();
        p.business = business;
        p.obligation = obligation;
        p.obligationType = obligation.getObligationType();
        p.entryType = ObligationPaymentEntryType.REVERSAL;
        p.transactionType = oppositeTransactionType;
        p.reversedPaymentId = targetSettlement.getId();
        p.reversedEntryType = ObligationPaymentEntryType.SETTLEMENT;
        p.paymentAmount = targetSettlement.getPaymentAmount();
        p.paymentCurrency = targetSettlement.getPaymentCurrency();
        p.paymentDate = reversalDate;
        p.exchangeRateToBase = targetSettlement.getExchangeRateToBase();
        p.exchangeRateSource = targetSettlement.getExchangeRateSource();
        p.exchangeRateCapturedAt = capturedAt;
        p.amountBase = targetSettlement.getAmountBase();
        p.baseCurrency = targetSettlement.getBaseCurrency();
        p.category = category;
        p.reference = reference;
        p.notes = notes;
        p.reversed = false;
        p.reversedAt = null;
        p.reversalReason = null;
        p.createdAt = now;
        return p;
    }

    public void markReversed(String reason, Instant reversedAt) {
        this.reversed = true;
        this.reversedAt = reversedAt;
        this.reversalReason = reason;
    }

    public Long getId() {
        return id;
    }

    public Business getBusiness() {
        return business;
    }

    public Obligation getObligation() {
        return obligation;
    }

    public SourceObligationType getObligationType() {
        return obligationType;
    }

    public ObligationPaymentEntryType getEntryType() {
        return entryType;
    }

    public TransactionType getTransactionType() {
        return transactionType;
    }

    public Long getReversedPaymentId() {
        return reversedPaymentId;
    }

    public ObligationPaymentEntryType getReversedEntryType() {
        return reversedEntryType;
    }

    public BigDecimal getPaymentAmount() {
        return paymentAmount;
    }

    public String getPaymentCurrency() {
        return paymentCurrency;
    }

    public LocalDate getPaymentDate() {
        return paymentDate;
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

    public TransactionCategory getCategory() {
        return category;
    }

    public String getReference() {
        return reference;
    }

    public String getNotes() {
        return notes;
    }

    public boolean isReversed() {
        return reversed;
    }

    public Instant getReversedAt() {
        return reversedAt;
    }

    public String getReversalReason() {
        return reversalReason;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
