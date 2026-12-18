package com.exflow.business;

import com.exflow.owner.Owner;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "businesses")
public class Business {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false, unique = true)
    private Owner owner;

    @Column(name = "business_name", nullable = false, length = 150)
    private String businessName;

    @Column(name = "business_type", nullable = false, length = 80)
    private String businessType;

    @Column(name = "location", nullable = false, length = 150)
    private String location;

    @Column(name = "onboarded_at", nullable = false)
    private Instant onboardedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Business() {
    }

    public Business(
            Owner owner,
            String businessName,
            String businessType,
            String location,
            Instant now
    ) {
        this.owner = owner;
        this.businessName = businessName;
        this.businessType = businessType;
        this.location = location;
        this.onboardedAt = now;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public Long getId() {
        return id;
    }

    public Owner getOwner() {
        return owner;
    }

    public String getBusinessName() {
        return businessName;
    }

    public String getBusinessType() {
        return businessType;
    }

    public String getLocation() {
        return location;
    }

    public Instant getOnboardedAt() {
        return onboardedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void updateProfile(
            String businessName,
            String businessType,
            String location,
            Instant now
    ) {
        this.businessName = businessName;
        this.businessType = businessType;
        this.location = location;
        this.updatedAt = now;
    }
}
