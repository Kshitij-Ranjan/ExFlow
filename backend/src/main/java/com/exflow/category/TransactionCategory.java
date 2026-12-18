package com.exflow.category;

import com.exflow.business.Business;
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

import java.time.Instant;
import java.util.Locale;

@Entity
@Table(name = "transaction_categories")
public class TransactionCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "business_id", nullable = false)
    private Business business;

    @Column(name = "name", nullable = false, length = 60)
    private String name;

    @Column(name = "normalized_name", nullable = false, length = 60)
    private String normalizedName;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "type", nullable = false, length = 16)
    private TransactionType type;

    @Column(name = "is_system_default", nullable = false)
    private boolean systemDefault;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected TransactionCategory() {
    }

    public TransactionCategory(
            Business business,
            String name,
            TransactionType type,
            boolean systemDefault,
            Instant createdAt
    ) {
        String trimmed = name.trim();
        this.business = business;
        this.name = trimmed;
        this.normalizedName = normalizeName(trimmed);
        this.type = type;
        this.systemDefault = systemDefault;
        this.createdAt = createdAt;
    }

    public static String normalizeName(String rawName) {
        return rawName.trim().toLowerCase(Locale.ROOT);
    }

    public Long getId() {
        return id;
    }

    public Business getBusiness() {
        return business;
    }

    public String getName() {
        return name;
    }

    public String getNormalizedName() {
        return normalizedName;
    }

    public TransactionType getType() {
        return type;
    }

    public boolean isSystemDefault() {
        return systemDefault;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
