package com.exflow.business;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

@Entity
@Table(name = "business_configurations")
public class BusinessConfiguration {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "business_id", nullable = false, unique = true)
    private Business business;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "base_currency", nullable = false, length = 3, columnDefinition = "char(3)")
    private String baseCurrency;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "display_currency", nullable = false, length = 3, columnDefinition = "char(3)")
    private String displayCurrency;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected BusinessConfiguration() {
    }

    public BusinessConfiguration(
            Business business,
            String baseCurrency,
            String displayCurrency,
            Instant now
    ) {
        this.business = business;
        this.baseCurrency = baseCurrency;
        this.displayCurrency = displayCurrency;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public Long getId() {
        return id;
    }

    public Business getBusiness() {
        return business;
    }

    public String getBaseCurrency() {
        return baseCurrency;
    }

    public String getDisplayCurrency() {
        return displayCurrency;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    /**
     * Presentation-only update. Authoritative baseCurrency remains immutable after onboarding.
     */
    public void updateDisplayCurrency(String newDisplayCurrency, Instant now) {
        this.displayCurrency = newDisplayCurrency;
        this.updatedAt = now;
    }
}
