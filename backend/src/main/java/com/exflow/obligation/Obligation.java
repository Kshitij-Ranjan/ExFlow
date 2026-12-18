package com.exflow.obligation;

import com.exflow.business.Business;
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
import jakarta.persistence.Version;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "obligations")
public class Obligation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "business_id", nullable = false)
    private Business business;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "obligation_type", nullable = false, length = 16)
    private SourceObligationType obligationType;

    @Column(name = "counterparty_name", nullable = false, length = 150)
    private String counterpartyName;

    @Column(name = "description", nullable = false, length = 160)
    private String description;

    @Column(name = "reference_number", length = 80)
    private String referenceNumber;

    @Column(name = "notes", length = 500)
    private String notes;

    @Column(name = "original_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal originalAmount;

    @Column(name = "settled_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal settledAmount;

    @Column(name = "outstanding_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal outstandingAmount;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "currency", nullable = false, length = 3, columnDefinition = "char(3)")
    private String currency;

    @Column(name = "issue_date", nullable = false)
    private LocalDate issueDate;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "status", nullable = false, length = 24)
    private ObligationStatus status;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancellation_reason", length = 200)
    private String cancellationReason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Obligation() {
    }

    public static Obligation createOpen(
            Business business,
            SourceObligationType obligationType,
            String counterpartyName,
            String description,
            String referenceNumber,
            String notes,
            BigDecimal originalAmount,
            String currency,
            LocalDate issueDate,
            LocalDate dueDate,
            Instant now
    ) {
        Obligation obligation = new Obligation();
        obligation.business = business;
        obligation.obligationType = obligationType;
        obligation.counterpartyName = counterpartyName;
        obligation.description = description;
        obligation.referenceNumber = referenceNumber;
        obligation.notes = notes;
        obligation.originalAmount = originalAmount;
        obligation.settledAmount = BigDecimal.ZERO.setScale(originalAmount.scale());
        obligation.outstandingAmount = originalAmount;
        obligation.currency = currency;
        obligation.issueDate = issueDate;
        obligation.dueDate = dueDate;
        obligation.status = ObligationStatus.OPEN;
        obligation.version = 0L;
        obligation.createdAt = now;
        obligation.updatedAt = now;
        return obligation;
    }

    public void updateMetadata(
            String counterpartyName,
            String description,
            String referenceNumber,
            LocalDate dueDate,
            String notes,
            Instant now
    ) {
        this.counterpartyName = counterpartyName;
        this.description = description;
        this.referenceNumber = referenceNumber;
        this.dueDate = dueDate;
        this.notes = notes;
        this.updatedAt = now;
    }

    public void applyReconciledBalances(BigDecimal netSettledAmount, Instant now) {
        BigDecimal clampedSettled = netSettledAmount;
        BigDecimal remaining = this.originalAmount.subtract(clampedSettled);
        this.settledAmount = clampedSettled;
        this.outstandingAmount = remaining;
        if (remaining.compareTo(BigDecimal.ZERO) == 0) {
            this.status = ObligationStatus.PAID;
        } else if (clampedSettled.compareTo(BigDecimal.ZERO) > 0) {
            this.status = ObligationStatus.PARTIALLY_PAID;
        } else {
            this.status = ObligationStatus.OPEN;
        }
        this.updatedAt = now;
    }

    public void cancel(String cancellationReason, Instant now) {
        this.status = ObligationStatus.CANCELLED;
        this.cancelledAt = now;
        this.cancellationReason = cancellationReason;
        this.updatedAt = now;
    }

    public boolean isOverdueAt(LocalDate todayUtc) {
        return (status == ObligationStatus.OPEN || status == ObligationStatus.PARTIALLY_PAID)
                && outstandingAmount.compareTo(BigDecimal.ZERO) > 0
                && dueDate.isBefore(todayUtc);
    }

    public Long getId() {
        return id;
    }

    public Business getBusiness() {
        return business;
    }

    public SourceObligationType getObligationType() {
        return obligationType;
    }

    public String getCounterpartyName() {
        return counterpartyName;
    }

    public String getDescription() {
        return description;
    }

    public String getReferenceNumber() {
        return referenceNumber;
    }

    public String getNotes() {
        return notes;
    }

    public BigDecimal getOriginalAmount() {
        return originalAmount;
    }

    public BigDecimal getSettledAmount() {
        return settledAmount;
    }

    public BigDecimal getOutstandingAmount() {
        return outstandingAmount;
    }

    public String getCurrency() {
        return currency;
    }

    public LocalDate getIssueDate() {
        return issueDate;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public ObligationStatus getStatus() {
        return status;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getCancelledAt() {
        return cancelledAt;
    }

    public String getCancellationReason() {
        return cancellationReason;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
